// Ejemplo de --pasos: abre Amigos y saca una foto antes y otra después.
// Copialo al scratchpad, cambiá los clics y pasalo con --pasos <archivo>.
// Buscá los elementos por rol y nombre (lo que lee un lector de pantalla), no por
// clases de CSS: así el script no se rompe cuando cambia el diseño.
export default async (page, { tamano, captura }) => {
  await captura('inicio')
  await page.getByRole('button', { name: /Abrir Amigos/ }).click()
  await page.waitForTimeout(700) // la animación del panel
  await captura('amigos')
  if (tamano === 'celu') {
    // en el celu, el mismo botón cierra: comprobarlo es parte de la prueba
    await page.getByRole('button', { name: /Cerrar Amigos/ }).click()
    await page.waitForTimeout(500)
    await captura('cerrado')
  }
}
