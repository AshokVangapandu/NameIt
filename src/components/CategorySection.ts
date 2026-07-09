import { createIconGrid, type IconGridIcon } from "./IconGrid";

export interface CategorySectionData<TIcon extends IconGridIcon> {
  id: string;
  name: string;
  count: number;
  icons: readonly TIcon[];
}

export interface CreateCategorySectionOptions<TIcon extends IconGridIcon> {
  category: CategorySectionData<TIcon>;
  selectedIconIds: ReadonlySet<string>;
  onCategoryToggle: (
    category: CategorySectionData<TIcon>,
    selected: boolean,
  ) => void;
  onIconToggle: (icon: TIcon, selected: boolean) => void;
  isOpen?: boolean;
  onOpenChange?: (category: CategorySectionData<TIcon>, isOpen: boolean) => void;
}

function isCategoryFullySelected<TIcon extends IconGridIcon>(
  category: CategorySectionData<TIcon>,
  selectedIconIds: ReadonlySet<string>,
): boolean {
  return (
    category.icons.length > 0 &&
    category.icons.every((icon) => selectedIconIds.has(icon.id))
  );
}

function isCategoryPartiallySelected<TIcon extends IconGridIcon>(
  category: CategorySectionData<TIcon>,
  selectedIconIds: ReadonlySet<string>,
): boolean {
  return category.icons.some((icon) => selectedIconIds.has(icon.id));
}

export function createCategorySection<TIcon extends IconGridIcon>({
  category,
  selectedIconIds,
  onCategoryToggle,
  onIconToggle,
  isOpen = false,
  onOpenChange,
}: CreateCategorySectionOptions<TIcon>): HTMLElement {
  const details = document.createElement("details");
  details.className = "curate-icons-category";
  details.open = isOpen;
  details.addEventListener("toggle", () => {
    onOpenChange?.(category, details.open);
  });

  const summary = document.createElement("summary");
  summary.className = "curate-icons-category-summary";

  const categoryCheckbox = document.createElement("input");
  categoryCheckbox.className = "curate-icons-checkbox";
  categoryCheckbox.type = "checkbox";
  categoryCheckbox.checked = isCategoryFullySelected(category, selectedIconIds);
  categoryCheckbox.indeterminate =
    isCategoryPartiallySelected(category, selectedIconIds) &&
    !isCategoryFullySelected(category, selectedIconIds);
  categoryCheckbox.setAttribute("aria-label", `Select ${category.name}`);
  categoryCheckbox.addEventListener("click", (event) => {
    event.stopPropagation();
  });
  categoryCheckbox.addEventListener("change", () => {
    onCategoryToggle(category, categoryCheckbox.checked);
  });

  const toggle = document.createElement("span");
  toggle.className = "curate-icons-category-toggle";
  toggle.setAttribute("aria-hidden", "true");

  const name = document.createElement("span");
  name.textContent = category.name;

  const count = document.createElement("span");
  count.className = "curate-icons-category-count";
  count.textContent = String(category.count);

  summary.appendChild(categoryCheckbox);
  summary.appendChild(toggle);
  summary.appendChild(name);
  summary.appendChild(count);
  details.appendChild(summary);

  details.appendChild(
    createIconGrid({ icons: category.icons, selectedIconIds, onIconToggle }),
  );

  return details;
}