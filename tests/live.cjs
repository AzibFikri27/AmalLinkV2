/**
 * Drives the real app in Chrome against the configured Firebase project.
 * Requires an authorized test account through PIC_EMAIL and PIC_PASSWORD.
 */
const { chromium } = require('playwright-core');

const BASE = process.env.APP_URL || 'http://localhost:5173';
let failures = 0;
const check = (name, condition, detail) => {
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures++;
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
};

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const consoleErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));

  console.log('Loading the app');
  await page.goto(BASE, { waitUntil: 'networkidle' });

  const bodyText = () => page.locator('body').innerText();
  let text = await bodyText();

  check('the app loads', text.includes('AmalLink'), text.slice(0, 120));
  check(
    'no unreadable-response error is shown',
    !text.includes('could not be read'),
    text.slice(0, 300)
  );

  const PIC_EMAIL = process.env.PIC_EMAIL || 'pic.one@example.com';
  const PIC_PASSWORD = process.env.PIC_PASSWORD || 'password123';
  console.log('  (signing in against Firebase)');

  console.log('\nSigning in');
  await page.fill('#login-email', PIC_EMAIL);
  await page.fill('#login-password', PIC_PASSWORD);
  await page.click('button[type="submit"]');
  // The sidebar nav is present at desktop width; the bottom nav is hidden here.
  await page.waitForSelector('nav[aria-label="Primary navigation"]', { timeout: 60000 });
  text = await bodyText();

  check('signing in shows the admin shell', text.includes('Dashboard'), text.slice(0, 300));
  check(
    'the signed-in PIC name is shown',
    text.includes('PIC One') || text.includes(PIC_EMAIL),
    text.slice(0, 300)
  );
  check('no server error is shown', !text.includes('could not be read'), text.slice(0, 300));

  console.log('\nDashboard');
  // The dashboard shows either the empty state or its three blocks.
  await page.waitForSelector('text=What needs you today, text=Nothing to look at yet', { timeout: 60000 });
  text = await bodyText();
  check(
    'the dashboard renders real content',
    (text.includes('What needs you today') && text.includes('Your projects')) || text.includes('Nothing to look at yet'),
    text.slice(0, 300)
  );

  console.log('\nCreating a project');
  await page.click('nav[aria-label="Primary navigation"] button:has-text("Projects")');
  await page.waitForSelector('button:has-text("New project")', { timeout: 60000 });

  const projectTitle = `Iftar and Friday Prep ${Date.now()}`;
  await page.click('button:has-text("New project")');
  await page.waitForSelector('#program-title', { timeout: 20000 });
  await page.fill('#program-title', projectTitle);
  await page.fill('#program-venue', 'Masjid Al-Jihad');
  await page.selectOption('#program-status', 'Active');
  await page.click('button:has-text("Create project")');
  await page.waitForSelector(`text=${projectTitle}`, { timeout: 60000 });
  text = await bodyText();
  check('the project is created and listed', text.includes(projectTitle), text.slice(0, 400));

  console.log('\nAdding a custom question');
  await page.click('button[role="tab"]:has-text("Form")');
  await page.waitForSelector('button:has-text("Add the first question")', { timeout: 60000 });
  await page.click('button:has-text("Add the first question")');
  await page.waitForSelector('#question-label', { timeout: 20000 });
  await page.fill('#question-label', 'Transport needed');
  await page.click('[role="dialog"] button:has-text("Add question")');
  await page.waitForSelector('text=Transport needed', { timeout: 60000 });
  text = await bodyText();
  check('the question is saved to Sheets', text.includes('Transport needed'), text.slice(0, 400));

  console.log('\nPosting a task');
  await page.click('button[role="tab"]:has-text("Tasks")');
  await page.waitForSelector('button:has-text("Post the first task")', { timeout: 60000 });
  await page.click('button:has-text("Post the first task")');
  await page.waitForSelector('#task-title', { timeout: 20000 });
  await page.fill('#task-title', 'Set up the prayer hall');
  await page.click('[role="dialog"] button:has-text("Post task")');
  await page.waitForSelector('text=Set up the prayer hall', { timeout: 60000 });
  text = await bodyText();
  check('the task is saved to Sheets', text.includes('Set up the prayer hall'), text.slice(0, 400));

  console.log('\nPublic registration');
  console.log('  Skipped: this admin app has no public registration endpoint.');

  console.log('\nRegistrations show the volunteer');
  await page.click('button[role="tab"]:has-text("Registrations")');
  await page.waitForSelector('text=Volunteer Live', { timeout: 60000 });
  text = await bodyText();
  check('the volunteer appears under Registrations', text.includes('Volunteer Live'), text.slice(0, 400));
  check('the volunteer count is shown', text.includes('Registrations (1)'), text.slice(0, 200));

  console.log('\nVolunteers page');
  await page.click('nav[aria-label="Primary navigation"] button:has-text("Volunteers")');
  await page.waitForSelector('text=Volunteer Live', { timeout: 60000 });
  text = await bodyText();
  check('the volunteer appears on the Volunteers page', text.includes('Volunteer Live'), text.slice(0, 400));

  console.log('\nRegistrations and CSV');
  await page.click('nav[aria-label="Primary navigation"] button:has-text("Projects")');
  await page.waitForSelector('button[role="tab"]:has-text("Registrations")', { timeout: 60000 });
  await page.click('button[role="tab"]:has-text("Registrations")');
  await page.waitForSelector('text=Volunteer Live', { timeout: 60000 });
  text = await bodyText();
  check('the registrations list shows the volunteer', text.includes('Volunteer Live'), text.slice(0, 400));

  console.log('\nCSV export from the Overview tab');
  await page.click('button[role="tab"]:has-text("Overview")');
  await page.waitForSelector('button:has-text("Export registrations as CSV")', { timeout: 60000 });
  const download = page.waitForEvent('download', { timeout: 60000 });
  await page.click('button:has-text("Export registrations as CSV")');
  let csvName = null;
  let csvBody = null;
  try {
    const file = await download;
    csvName = file.suggestedFilename();
    const stream = await file.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    csvBody = Buffer.concat(chunks).toString('utf8');
  } catch {
    csvName = null;
  }
  check('the CSV download starts', !!csvName && csvName.endsWith('.csv'), String(csvName));
  check(
    'the CSV carries the base headers and the volunteer',
    !!csvBody &&
      csvBody.includes('Name,Email,Phone,Registered at') &&
      csvBody.includes('Volunteer Live'),
    String(csvBody).slice(0, 200)
  );

  console.log('\nMobile width 375px');
  await page.setViewportSize({ width: 375, height: 780 });
  await page.click('button[role="tab"]:has-text("Registrations")');
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check('there is no horizontal overflow at 375px', overflow <= 0, `overflow ${overflow}px`);
  const navCount = await page.locator('nav[aria-label="Bottom navigation"] button').count();
  check('the bottom nav shows three items', navCount === 3, String(navCount));

  // Account actions stay discoverable behind one labelled button.
  const accountButton = page.getByRole('button', { name: 'Account', exact: true });
  check('Account is reachable at 375px', await accountButton.isVisible());
  await accountButton.click();
  const accountDialog = page.getByRole('dialog', { name: 'Account' });
  await accountDialog.waitFor();
  check('the Account sheet contains sign out', await accountDialog.getByRole('button', { name: 'Sign out', exact: true }).isVisible());
  const mobilePics = accountDialog.getByRole('button', { name: 'PIC accounts', exact: true });
  check('PIC accounts is reachable at 375px', await mobilePics.isVisible());
  await page.keyboard.press('Escape');
  check('Escape closes the Account sheet', await accountDialog.count() === 0);

  console.log('\nPIC accounts on mobile');
  await accountButton.click();
  await accountDialog.getByRole('button', { name: 'PIC accounts', exact: true }).click();
  await page.waitForSelector('h2:has-text("PIC accounts")', { timeout: 60000 });
  text = await bodyText();
  check('the PIC accounts view opens on mobile', text.includes('PIC One'), text.slice(0, 300));

  for (const width of [320, 375, 390, 768]) {
    await page.setViewportSize({ width, height: 780 });
    const widthOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`there is no horizontal overflow at ${width}px`, widthOverflow <= 0, `overflow ${widthOverflow}px`);
  }

  console.log('\nSign out');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(300);
  await page.click('nav[aria-label="Primary navigation"] ~ * button:has-text("Sign out"), aside button:has-text("Sign out")');
  await page.waitForSelector('text=Sign in to the admin console', { timeout: 60000 });
  text = await bodyText();
  check('signing out returns to the login screen', text.includes('Sign in to the admin console'), text.slice(0, 200));

  console.log('\nConsole output');
  const realErrors = consoleErrors.filter((e) => !e.includes('favicon'));
  check('the browser console is clean', realErrors.length === 0, realErrors.join(' | '));

  await browser.close();
  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
