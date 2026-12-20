// Existing Automation Lab browser tests exercise the full workbench, which kid mode hides.
// Turn on Grown-up tools through the real hold-to-change control, as a parent would.
export async function enableGrownUpTools(page) {
  await page.getByRole('button', { name: 'Free Build', exact: true }).waitFor();
  // Preferences persist per browser profile, so a second page may already have them on.
  const note = page.getByText('Grown-up tools are on. Turn them off in More.');
  if (await note.count()) return;
  await page.getByRole('button', { name: 'More options', exact: true }).click();
  // The click leaves the mouse where the menu opens. If the toggle lands under it, focusing
  // can scroll the toggle away and its pointerleave cancels the hold, so park the mouse first.
  await page.mouse.move(1, 1);
  const toggle = page.locator('[data-grown-up-toggle="off"]');
  await toggle.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(2150);
  await page.keyboard.up('Space');
  await page.getByText('Grown-up tools are on. Turn them off in More.').waitFor();
}
