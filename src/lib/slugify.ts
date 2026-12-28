/** Slug estable para `Category.key` a partir de la etiqueta que escribe el
 * admin (p. ej. "Mascotas" -> "mascotas", "Seguro Medico" -> "seguro-medico"). */
export function slugify(label: string): string {
  const base = label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "categoria";
}
