import { test, expect } from '@playwright/test';

// The owner invites an administrator and a branch manager, each accepts, and each sees only what
// their role allows: billing read-only for the administrator (ADR 24), their own team and no
// billing for the branch manager (ADR 23). Serial: the later tests use the invitation links.
test.describe.configure({ mode: 'serial' });

const stamp = Date.now();
const password = `E2e-Staff-Password-${stamp}!`;
const people = {
  admin: { email: `e2e-admin-${stamp}@nexorarent.test`, first: 'Ada', last: 'Admin' },
  manager: { email: `e2e-manager-${stamp}@nexorarent.test`, first: 'Bora', last: 'Branch' },
};
const links = {};

async function signIn(page, email, secret) {
  await page.goto('/staff/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(secret);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL('/admin');
}

async function invite(page, person, role, { firstBranchOnly = false } = {}) {
  await page.getByRole('button', { name: 'Invite staff' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite staff' });
  await dialog.getByLabel('Email').fill(person.email);
  await dialog.getByLabel('Role').selectOption({ label: role });
  if (firstBranchOnly) {
    await dialog.getByRole('checkbox').first().check();
  }
  await dialog.getByRole('button', { name: 'Invite staff' }).click();

  const linkDialog = page.getByRole('dialog', { name: 'Invitation link' });
  const url = await linkDialog.getByLabel('Invitation link').inputValue();
  expect(url).toContain('/staff/invitation#token=');
  // The footer button; the header's X is also labelled Close.
  await linkDialog.getByRole('button', { name: 'Close' }).last().click();
  await expect(page.getByText(person.email)).toBeVisible();
  return url;
}

async function accept(page, url, person) {
  await page.goto(url);
  await page.getByLabel('First Name').fill(person.first);
  await page.getByLabel('Last Name').fill(person.last);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(page.getByText(/invitation accepted/i)).toBeVisible();
}

test('owner sees the bill and invites an administrator and a branch manager', async ({ page }) => {
  await signIn(page, process.env.E2E_ADMIN_EMAIL || 'e2e-admin@nexorarent.test', process.env.E2E_ADMIN_PASSWORD || 'TestAdminPassword!2026');

  await page.locator('a[href="/admin/billing"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Billing' })).toBeVisible();
  await expect(page.getByText('Demo billing: only test cards, and no real money is charged.')).toBeVisible();
  await expect(page.getByText('Standard')).toBeVisible();

  await page.locator('a[href="/admin/staff"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible();
  links.admin = await invite(page, people.admin, 'Administrator');
  links.manager = await invite(page, people.manager, 'Branch manager', { firstBranchOnly: true });
  await expect(page.getByRole('heading', { name: 'Open invitations' })).toBeVisible();
});

test('an administrator sees billing but cannot give the owner role', async ({ page }) => {
  test.skip(!links.admin, 'needs the invitation from the owner test');
  await accept(page, links.admin, people.admin);
  await signIn(page, people.admin.email, password);

  await page.locator('a[href="/admin/billing"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Billing' })).toBeVisible();
  // Only an owner changes the card or cancels (billing.manage).
  await expect(page.getByRole('button', { name: /cancel/i })).toHaveCount(0);

  await page.locator('a[href="/admin/staff"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible();
  await page.getByRole('button', { name: 'Invite staff' }).click();
  const roles = page.getByRole('dialog', { name: 'Invite staff' }).getByLabel('Role');
  await expect(roles.locator('option', { hasText: 'Administrator' })).toHaveCount(1);
  await expect(roles.locator('option', { hasText: /^Owner$/ })).toHaveCount(0);
});

test('a branch manager manages their own team and never sees billing', async ({ page }) => {
  test.skip(!links.manager, 'needs the invitation from the owner test');
  await accept(page, links.manager, people.manager);
  await signIn(page, people.manager.email, password);

  await expect(page.locator('a[href="/admin/billing"]')).toHaveCount(0);
  await expect(page.locator('a[href="/admin/support-access"]')).toHaveCount(0);

  await page.locator('a[href="/admin/staff"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'My team' })).toBeVisible();
  await expect(page.getByText(people.manager.email)).toBeVisible();

  await page.getByRole('button', { name: 'Invite staff' }).click();
  const roles = page.getByRole('dialog', { name: 'Invite staff' }).getByLabel('Role');
  // A branch manager gives branch roles only (ADR 23).
  for (const reserved of [/^Owner$/, /^Administrator$/, /^Branch manager$/]) {
    await expect(roles.locator('option', { hasText: reserved })).toHaveCount(0);
  }
  await expect(roles.locator('option', { hasText: 'Reservation agent' })).toHaveCount(1);

  // Going to the billing page directly shows no bill either: the API refuses it.
  await page.goto('/admin/billing');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Standard')).toHaveCount(0);
});
