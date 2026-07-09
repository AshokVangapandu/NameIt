export interface IconGridIcon {
  id: string;
  name: string;
}

export interface CreateIconGridOptions<TIcon extends IconGridIcon> {
  icons: readonly TIcon[];
  selectedIconIds: ReadonlySet<string>;
  onIconToggle: (icon: TIcon, selected: boolean) => void;
}

export function createIconGrid<TIcon extends IconGridIcon>({
  icons,
  selectedIconIds,
  onIconToggle,
}: CreateIconGridOptions<TIcon>): HTMLElement {
  const iconList = document.createElement("div");
  iconList.className = "curate-icons-name-list";

  for (const icon of icons) {
    const iconItem = document.createElement("label");
    iconItem.className = "curate-icons-name-item";

    const iconCheckbox = document.createElement("input");
    iconCheckbox.className = "curate-icons-checkbox";
    iconCheckbox.type = "checkbox";
    iconCheckbox.checked = selectedIconIds.has(icon.id);
    iconCheckbox.addEventListener("change", () => {
      onIconToggle(icon, iconCheckbox.checked);
    });

    const iconName = document.createElement("span");
    iconName.className = "curate-icons-name-text";
    iconName.textContent = icon.name;

    iconItem.appendChild(iconCheckbox);
    iconItem.appendChild(iconName);
    iconList.appendChild(iconItem);
  }

  return iconList;
}
