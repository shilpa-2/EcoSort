import React from "react";
import {
  Box,
  Wine,
  Wrench,
  FileText,
  Milk,
  Trash2,
} from "lucide-react";
import { CATEGORY_MAP } from "../constants/categories";

const ICONS = {
  Cardboard: Box,
  Glass: Wine,
  Metal: Wrench,
  Paper: FileText,
  Plastic: Milk,
  Trash: Trash2,
};

export function CategoryIcon({ category, className = "h-4 w-4" }) {
  const Icon = ICONS[category] || Trash2;
  return <Icon className={className} aria-hidden="true" />;
}

export function CategoryBadge({ category, size = "md" }) {
  const meta = CATEGORY_MAP[category] || CATEGORY_MAP.Trash;
  const padding = size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${padding} ${meta.bgLight} ${meta.textDark} ${meta.borderLight}`}
    >
      <CategoryIcon category={category} className="h-3.5 w-3.5" />
      {category}
    </span>
  );
}
