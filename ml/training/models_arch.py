"""CNN architectures for EcoSort AI: Custom CNN and MobileNetV2 Transfer Learning."""

from typing import Optional
import tensorflow as tf

from ml.config import IMG_SHAPE, NUM_CLASSES


def build_custom_cnn(
    num_classes: int = NUM_CLASSES,
    input_shape: tuple[int, int, int] = IMG_SHAPE,
    learning_rate: float = 1.5e-3,
) -> tf.keras.Model:
    """Build a 4-block depthwise-separable custom CNN with BatchNorm and GlobalAveragePooling2D."""
    inputs = tf.keras.Input(shape=input_shape, name="input_image")

    # Block 1 (strided stem for fast spatial downsampling 224->112->56)
    x = tf.keras.layers.Conv2D(32, (3, 3), strides=2, padding="same", use_bias=False, name="conv1_1")(inputs)
    x = tf.keras.layers.BatchNormalization(name="bn1_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu1_1")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool1")(x)

    # Block 2
    x = tf.keras.layers.SeparableConv2D(64, (3, 3), padding="same", use_bias=False, name="conv2_1")(x)
    x = tf.keras.layers.BatchNormalization(name="bn2_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu2_1")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool2")(x)

    # Block 3
    x = tf.keras.layers.SeparableConv2D(128, (3, 3), padding="same", use_bias=False, name="conv3_1")(x)
    x = tf.keras.layers.BatchNormalization(name="bn3_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu3_1")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool3")(x)
    x = tf.keras.layers.Dropout(0.15, name="drop3")(x)

    # Block 4 (final convolutional layer exposed for Grad-CAM)
    x = tf.keras.layers.SeparableConv2D(256, (3, 3), padding="same", use_bias=False, name="conv4_1")(x)
    x = tf.keras.layers.BatchNormalization(name="bn4_1")(x)
    x = tf.keras.layers.Activation("relu", name="last_conv")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool4")(x)

    # Classifier head
    x = tf.keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = tf.keras.layers.Dropout(0.25, name="drop_head")(x)
    x = tf.keras.layers.Dense(128, activation="relu", name="fc1")(x)
    x = tf.keras.layers.Dropout(0.2, name="drop_fc1")(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax", name="predictions")(x)

    model = tf.keras.Model(inputs=inputs, outputs=outputs, name="EcoSort_CustomCNN")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def build_custom_cnn_improved(
    num_classes: int = NUM_CLASSES,
    input_shape: tuple[int, int, int] = IMG_SHAPE,
    learning_rate: float = 1e-3,
) -> tf.keras.Model:
    """Build an improved lightweight 4-stage SeparableConv2D CNN with BatchNorm and L2 regularization."""
    reg = tf.keras.regularizers.l2(1e-4)
    inputs = tf.keras.Input(shape=input_shape, name="input_image")

    # Stage 1: Preserve 224->112 texture extraction, then downsample to 56x56 via strided SeparableConv
    x = tf.keras.layers.Conv2D(
        32, (3, 3), padding="same", use_bias=False, kernel_regularizer=reg, name="conv1_1"
    )(inputs)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn1_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu1_1")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool1")(x)

    x = tf.keras.layers.SeparableConv2D(
        64, (3, 3), strides=2, padding="same", use_bias=False, pointwise_regularizer=reg, name="conv1_2"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn1_2")(x)
    x = tf.keras.layers.Activation("relu", name="relu1_2")(x)

    # Stage 2 (56 -> 28)
    x = tf.keras.layers.SeparableConv2D(
        96, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv2_1"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn2_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu2_1")(x)
    x = tf.keras.layers.SeparableConv2D(
        96, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv2_2"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn2_2")(x)
    x = tf.keras.layers.Activation("relu", name="relu2_2")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool2")(x)

    # Stage 3 (28 -> 14)
    x = tf.keras.layers.SeparableConv2D(
        160, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv3_1"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn3_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu3_1")(x)
    x = tf.keras.layers.SeparableConv2D(
        160, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv3_2"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn3_2")(x)
    x = tf.keras.layers.Activation("relu", name="relu3_2")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool3")(x)
    x = tf.keras.layers.Dropout(0.15, name="drop3")(x)

    # Stage 4 (14 -> 7, final conv exposed for Grad-CAM)
    x = tf.keras.layers.SeparableConv2D(
        256, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv4_1"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn4_1")(x)
    x = tf.keras.layers.Activation("relu", name="relu4_1")(x)
    x = tf.keras.layers.SeparableConv2D(
        256, (3, 3), padding="same", use_bias=False, pointwise_regularizer=reg, name="conv4_2"
    )(x)
    x = tf.keras.layers.BatchNormalization(momentum=0.9, name="bn4_2")(x)
    x = tf.keras.layers.Activation("relu", name="last_conv")(x)
    x = tf.keras.layers.MaxPooling2D((2, 2), name="pool4")(x)
    x = tf.keras.layers.Dropout(0.20, name="drop4")(x)

    # Classifier head
    x = tf.keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = tf.keras.layers.Dropout(0.30, name="drop_head")(x)
    x = tf.keras.layers.Dense(192, activation="relu", kernel_regularizer=reg, name="fc1")(x)
    x = tf.keras.layers.Dropout(0.25, name="drop_fc1")(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax", name="predictions")(x)

    model = tf.keras.Model(inputs=inputs, outputs=outputs, name="EcoSort_CustomCNN_Improved")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def build_mobilenetv2(
    num_classes: int = NUM_CLASSES,
    input_shape: tuple[int, int, int] = IMG_SHAPE,
    weights: Optional[str] = "imagenet",
    learning_rate: float = 1e-3,
    trainable_backbone: bool = False,
) -> tf.keras.Model:
    """Build a MobileNetV2 transfer learning model with a single flat Functional graph.

    Using `base_model.input` directly as `Model(inputs=base_model.input, ...)` keeps
    all convolutional layers (e.g. `out_relu`) directly addressable for Grad-CAM.
    """
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=input_shape,
        include_top=False,
        weights=weights,
    )
    base_model.trainable = trainable_backbone

    x = base_model.output
    x = tf.keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = tf.keras.layers.Dropout(0.3, name="drop_1")(x)
    x = tf.keras.layers.Dense(128, activation="relu", name="fc1")(x)
    x = tf.keras.layers.Dropout(0.2, name="drop_2")(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax", name="predictions")(x)

    model = tf.keras.Model(inputs=base_model.input, outputs=outputs, name="EcoSort_MobileNetV2")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model
