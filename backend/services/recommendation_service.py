"""Configurable Smart Waste Disposal Recommendation Engine."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

LOCAL_RULES_DISCLAIMER = (
    "Local municipal recycling rules vary by city and material recovery facility. "
    "Always verify resin codes, contamination limits, and bin colors with your local authority."
)

REGION_PROFILES = {
    "default": {
        "id": "default",
        "name": "Standard Municipal (Default)",
        "description": "Balanced curbside recycling guidelines for standard single-stream or dual-stream collection.",
    },
    "strict_single_stream": {
        "id": "strict_single_stream",
        "name": "Strict Single-Stream (Zero Wish-Cycling)",
        "description": "Conservative rules rejecting ambiguous plastics, broken glass, and lightly soiled paper to prevent batch contamination.",
    },
    "eu_deposit_return": {
        "id": "eu_deposit_return",
        "name": "Deposit-Return & Source-Separated (EU Style)",
        "description": "Separates beverage bottles/cans for deposit-return kiosks and color-segregated glass bottle banks.",
    },
}

DEFAULT_DISPOSAL_RULES: dict[str, dict[str, Any]] = {
    "Cardboard": {
        "category": "Cardboard",
        "recyclable": True,
        "recyclable_label": "Generally Recyclable",
        "recommended_bin": "Blue / Paper & Cardboard Recycling Bin",
        "bin_color": "#2563EB",
        "disposal_method": "Place in dry paper and cardboard recycling collection.",
        "preparation_steps": [
            "Flatten boxes completely to save collection bin and transport volume.",
            "Remove plastic packing tape, foam inserts, and shipping labels where practical.",
            "Keep dry and clean; compost or discard grease-soaked food boxes separately.",
        ],
        "common_examples": [
            "Corrugated shipping boxes",
            "Cereal and dry-food cartons",
            "Paperboard packaging sleeves",
            "Clean delivery cartons",
        ],
        "description": (
            "Thick paper-based packaging made from corrugated fiberboard or heavy paperboard."
        ),
        "environmental_impact": (
            "Recycling cardboard recovers long wood fibers, cuts landfill methane emissions, "
            "and uses significantly less water and energy than manufacturing virgin pulp."
        ),
    },
    "Glass": {
        "category": "Glass",
        "recyclable": True,
        "recyclable_label": "Generally Recyclable",
        "recommended_bin": "Green / Designated Glass Recycling Bin",
        "bin_color": "#059669",
        "disposal_method": "Deposit in designated glass container collection (or color-sorted bottle bank).",
        "preparation_steps": [
            "Empty and lightly rinse jars and bottles to remove food residue.",
            "Remove metal or plastic lids and recycle them according to material type.",
            "Wrap broken glass securely in thick paper or cardboard and check local rules before binning.",
            "Keep heat-resistant cookware, mirrors, and lightbulbs out of bottle glass streams.",
        ],
        "common_examples": [
            "Beverage bottles (clear, green, amber)",
            "Food jars and condiment containers",
            "Glass sauce bottles",
        ],
        "description": (
            "Rigid silica-based container glass capable of closed-loop reprocessing without quality loss."
        ),
        "environmental_impact": (
            "Glass can be remelted indefinitely into cullet, reducing raw sand extraction "
            "and lowering furnace energy consumption by roughly 20–30% compared to virgin batching."
        ),
    },
    "Metal": {
        "category": "Metal",
        "recyclable": True,
        "recyclable_label": "Generally Recyclable",
        "recommended_bin": "Yellow / Metal & Can Recycling Bin",
        "bin_color": "#D97706",
        "disposal_method": "Place clean metal cans and tins in metal or mixed-container recycling.",
        "preparation_steps": [
            "Empty contents and rinse food or beverage cans quickly.",
            "Tuck sharp tin lids inside the can or handle carefully.",
            "Do not crush aerosol cans; ensure they are completely empty before local check.",
        ],
        "common_examples": [
            "Aluminum soda cans",
            "Steel and tin food cans",
            "Clean aluminum foil trays",
            "Metal jar lids",
        ],
        "description": (
            "Ferrous (steel/tin) and non-ferrous (aluminum) household packaging metals."
        ),
        "environmental_impact": (
            "Recycling aluminum saves up to 95% of the energy required to refine primary bauxite ore, "
            "while steel recycling preserves iron ore and reduces industrial CO2 output."
        ),
    },
    "Paper": {
        "category": "Paper",
        "recyclable": True,
        "recyclable_label": "Generally Recyclable",
        "recommended_bin": "Blue / Paper Recycling Bin",
        "bin_color": "#2563EB",
        "disposal_method": "Place clean, dry paper in designated paper recycling collection.",
        "preparation_steps": [
            "Keep paper clean, flat, and completely dry.",
            "Separate food-soiled napkins, tissues, or wax/plastic-coated paper.",
            "Remove large plastic window envelopes or spiral bindings if requested locally.",
        ],
        "common_examples": [
            "Office printer paper and notebooks",
            "Newspapers and magazines",
            "Envelopes and flyers",
            "Paper shopping bags",
        ],
        "description": (
            "Cellulose-fiber sheets including newsprint, office paper, envelopes, and printed media."
        ),
        "environmental_impact": (
            "Recovering clean paper reduces deforestation pressure, prevents anaerobic decomposition "
            "into methane in landfills, and lowers pulping energy and bleach demand."
        ),
    },
    "Plastic": {
        "category": "Plastic",
        "recyclable": True,
        "recyclable_label": "Conditionally Recyclable (Check Resin Code)",
        "recommended_bin": "Yellow / Plastic & Container Recycling Bin",
        "bin_color": "#0D9488",
        "disposal_method": "Place accepted clean rigid plastics (typically #1 PET, #2 HDPE, #5 PP) in recycling.",
        "preparation_steps": [
            "Empty and lightly rinse bottles, tubs, and jugs.",
            "Check the resin identification number (1–7) against local curbside acceptance.",
            "Keep soft plastic films, wrappers, and bags out of single-stream bins unless accepted.",
        ],
        "common_examples": [
            "PET water and beverage bottles (#1)",
            "HDPE milk jugs and detergent bottles (#2)",
            "Rigid PP food tubs and caps (#5)",
            "Clear plastic containers",
        ],
        "description": (
            "Synthetic polymer packaging across rigid bottles, tubs, and flexible films."
        ),
        "environmental_impact": (
            "Proper sorting prevents persistent polymer fragmentation into microplastics in waterways "
            "and displaces virgin fossil feedstock used in new packaging."
        ),
    },
    "Trash": {
        "category": "Trash",
        "recyclable": False,
        "recyclable_label": "General Residual Waste (Non-Recyclable)",
        "recommended_bin": "Dark Gray / General Residual Waste Bin",
        "bin_color": "#475569",
        "disposal_method": "Dispose in general residual waste collection (or special drop-off if hazardous).",
        "preparation_steps": [
            "Confirm no clean recyclable or compostable items are mixed in.",
            "Bag securely to prevent litter and pest attraction.",
            "Never put batteries, e-waste, chemicals, or medical sharps in household trash—use special drop-off.",
        ],
        "common_examples": [
            "Multi-layer foil snack wrappers",
            "Heavily food-contaminated packaging",
            "Broken ceramics or mixed composite items",
            "Disposable hygiene products",
        ],
        "description": (
            "Composite, contaminated, or non-recoverable residual materials unsuitable for standard recycling."
        ),
        "environmental_impact": (
            "Keeping residual trash out of recycling streams prevents 'wish-cycling' contamination, "
            "which can cause entire batches of clean recyclables to be rejected and landfilled."
        ),
    },
}

REGION_OVERRIDES: dict[str, dict[str, dict[str, Any]]] = {
    "strict_single_stream": {
        "Plastic": {
            "recommended_bin": "Curbside Single-Stream (#1 & #2 Bottles Only)",
            "disposal_method": "Recycle ONLY narrow-neck #1 PET and #2 HDPE bottles; place films, clamshells, and #3–#7 plastics in residual waste.",
        },
        "Glass": {
            "recommended_bin": "Drop-Off Glass Depot (No Curbside Broken Glass)",
            "disposal_method": "Drop intact glass bottles/jars at municipal depots; bag broken glass safely for residual trash to protect sorting workers.",
        },
    },
    "eu_deposit_return": {
        "Plastic": {
            "recommended_bin": "Reverse Vending Deposit Kiosk (PET) / Yellow Packaging Bin",
            "disposal_method": "Return deposit-marked PET beverage bottles uncrushed with barcode intact to deposit kiosks; place non-deposit rigid plastics in Yellow Packaging.",
        },
        "Metal": {
            "recommended_bin": "Reverse Vending Deposit Kiosk (Cans) / Yellow Packaging Bin",
            "disposal_method": "Return deposit-marked aluminum beverage cans uncrushed to deposit kiosks; place tin food cans in Yellow Packaging.",
        },
        "Glass": {
            "recommended_bin": "Color-Separated Bottle Bank (Clear / Green / Amber)",
            "disposal_method": "Sort bottles and jars by glass color at neighborhood bottle banks during permitted daytime hours.",
        },
    },
}


class RecommendationService:
    """Provides configurable disposal recommendations by category and region."""

    def __init__(self, region: str = "default", rules_file: Path | None = None) -> None:
        self.default_region = region if region in REGION_PROFILES else "default"
        self.base_rules = {k: dict(v) for k, v in DEFAULT_DISPOSAL_RULES.items()}
        self.custom_overrides: dict[str, Any] = {}
        if rules_file and Path(rules_file).is_file():
            self.custom_overrides = json.loads(Path(rules_file).read_text())

    def list_regions(self) -> list[dict[str, str]]:
        return list(REGION_PROFILES.values())

    def get_recommendation(self, category: str, region: str | None = None) -> dict[str, Any]:
        active_region = region if region in REGION_PROFILES else self.default_region
        matched_key = "Trash"
        for key in self.base_rules:
            if key.lower() == category.lower():
                matched_key = key
                break

        rule = dict(self.base_rules[matched_key])
        if active_region in REGION_OVERRIDES and matched_key in REGION_OVERRIDES[active_region]:
            rule.update(REGION_OVERRIDES[active_region][matched_key])
        if active_region in self.custom_overrides and matched_key in self.custom_overrides[active_region]:
            rule.update(self.custom_overrides[active_region][matched_key])

        return {
            **rule,
            "region": active_region,
            "region_name": REGION_PROFILES[active_region]["name"],
            "local_rules_note": LOCAL_RULES_DISCLAIMER,
        }

    def get_all_guides(self, region: str | None = None) -> list[dict[str, Any]]:
        order = ["Cardboard", "Glass", "Metal", "Paper", "Plastic", "Trash"]
        return [self.get_recommendation(cat, region=region) for cat in order]
