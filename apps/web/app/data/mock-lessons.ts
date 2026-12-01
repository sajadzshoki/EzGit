/**
 * Mock learning content (Phase 1 demonstration).
 *
 * Content follows the `@ezgit/learning-engine` schema and is NEVER hardcoded
 * in Vue components (docs/LEARNING-SYSTEM.md). Lesson 1 mirrors the official
 * learning-workspace UI reference (docs/references/ui/).
 */

import type { ContentCatalog, LessonDefinition, LocalizedText } from '@ezgit/learning-engine';

const t = (en: string, fa: string): LocalizedText => ({ en, fa });

export const MOCK_LESSONS: LessonDefinition[] = [
  {
    id: 'first-commit',
    slug: 'first-commit',
    level: 'beginner',
    pathId: 'beginner-path',
    order: 1,
    title: t('Your First Commit', 'اولین کامیت شما'),
    summary: t(
      "Let's make your first change and commit it to Git. This is the most basic and important step in Git.",
      'بیایید اولین تغییرتان را ایجاد و در Git کامیت کنیم. این ابتدایی‌ترین و مهم‌ترین قدم در Git است.',
    ),
    estimatedMinutes: 10,
    steps: [
      {
        id: 'step-1',
        title: t('Check the status', 'بررسی وضعیت'),
        body: t(
          'Run git status to see the current state of your repository. It is always safe to run.',
          'دستور git status را اجرا کنید تا وضعیت فعلی مخزن را ببینید. اجرای این دستور همیشه امن است.',
        ),
        commandSuggestions: ['git status'],
        expectedOutcome: t(
          'Git lists untracked files (index.html, styles.css).',
          'Git فایل‌های untracked را فهرست می‌کند (index.html، styles.css).',
        ),
      },
      {
        id: 'step-2',
        title: t('Add your file', 'افزودن فایل'),
        body: t(
          'Stage index.html so Git knows you want it in the next commit.',
          'فایل index.html را staged کنید تا Git بداند آن را برای کامیت بعدی می‌خواهید.',
        ),
        commandSuggestions: ['git add index.html'],
        expectedOutcome: t(
          'index.html moves to "Changes to be committed".',
          'index.html به بخش Changes to be committed منتقل می‌شود.',
        ),
      },
      {
        id: 'step-3',
        title: t('Commit your changes', 'کامیت تغییرات'),
        body: t(
          'Save the staged change as a snapshot with a clear message.',
          'تغییر staged را با یک پیام واضح به‌عنوان یک snapshot ذخیره کنید.',
        ),
        commandSuggestions: ['git commit -m "Initial commit"'],
        expectedOutcome: t(
          'Git records a new commit on branch main.',
          'Git یک کامیت جدید روی شاخه main ثبت می‌کند.',
        ),
      },
      {
        id: 'step-4',
        title: t('View history', 'مشاهده تاریخچه'),
        body: t(
          'Read the commit history to confirm your snapshot was recorded.',
          'تاریخچه کامیت‌ها را بخوانید تا مطمئن شوید snapshot شما ثبت شده است.',
        ),
        commandSuggestions: ['git log'],
        expectedOutcome: t(
          'Your commit appears at the top of the log.',
          'کامیت شما در بالای فهرست log ظاهر می‌شود.',
        ),
      },
    ],
    commandIds: ['git-status', 'git-add', 'git-commit', 'git-log'],
    concept: {
      question: t('What is a Commit?', 'کامیت چیست؟'),
      answer: t(
        'A commit is a snapshot of your project at a point in time. Git records who made the change, when, and why — so you can always return to that exact state.',
        'کامیت یک snapshot از پروژه شما در یک لحظه مشخص است. Git ثبت می‌کند چه کسی تغییر را انجام داده، چه زمانی و چرا — تا همیشه بتوانید به همان وضعیت برگردید.',
      ),
      whenToUse: t(
        'Commit whenever your project reaches a working state you might want to return to — small, focused commits are easier to understand than one giant one.',
        'هر زمان پروژه به وضعیتی کارآمد رسید که ممکن است بخواهید به آن برگردید، کامیت کنید — کامیت‌های کوچک و متمرکز از یک کامیت بزرگ قابل‌فهم‌ترند.',
      ),
    },
    visualization: {
      kind: 'commit-graph',
      commandIds: ['git-commit', 'git-log'],
    },
  },
  {
    id: 'checking-status',
    slug: 'checking-status',
    level: 'beginner',
    pathId: 'beginner-path',
    order: 2,
    title: t('Checking Repository Status', 'بررسی وضعیت مخزن'),
    summary: t(
      'Learn to read git status output and understand staged, modified, and untracked files.',
      'خواندن خروجی git status را یاد بگیرید و فایل‌های staged، تغییرکرده و untracked را بشناسید.',
    ),
    estimatedMinutes: 8,
    steps: [
      {
        id: 'step-1',
        title: t('Read the status', 'خواندن وضعیت'),
        body: t(
          'Run git status and read each section.',
          'دستور git status را اجرا و هر بخش را بخوانید.',
        ),
        commandSuggestions: ['git status'],
      },
      {
        id: 'step-2',
        title: t('Compare with diff', 'مقایسه با diff'),
        body: t(
          'See what changed inside modified files.',
          'ببینید داخل فایل‌های تغییرکرده چه چیزی عوض شده است.',
        ),
        commandSuggestions: ['git diff'],
      },
      {
        id: 'step-3',
        title: t('Stage everything', 'staging همه‌چیز'),
        body: t('Stage all pending changes at once.', 'همه تغییرات معلق را یکجا staged کنید.'),
        commandSuggestions: ['git add .'],
      },
    ],
    commandIds: ['git-status', 'git-diff', 'git-add'],
    concept: {
      question: t('Why check before you change?', 'چرا قبل از تغییر بررسی کنیم؟'),
      answer: t(
        'git status and git diff show what Git currently sees: which files changed, what is staged, and what is not tracked yet. They never modify anything.',
        'دستورات git status و git diff نشان می‌دهند Git در حال حاضر چه می‌بیند: کدام فایل‌ها تغییر کرده‌اند، چه چیزی staged است و چه چیزی هنوز track نشده. این دستورات هیچ چیزی را تغییر نمی‌دهند.',
      ),
      whenToUse: t(
        'Run them before staging or committing — they are always safe and keep you oriented.',
        'قبل از staging یا کامیت اجراشان کنید — همیشه امن‌اند و به شما دید روشنی می‌دهند.',
      ),
    },
  },
  {
    id: 'branches-intro',
    slug: 'branches-intro',
    level: 'beginner',
    pathId: 'beginner-path',
    order: 3,
    title: t('Your First Branch', 'اولین شاخه شما'),
    summary: t(
      'Create a branch, switch between branches, and keep your work organized.',
      'یک شاخه بسازید، بین شاخه‌ها جابه‌جا شوید و کارتان را منظم نگه دارید.',
    ),
    estimatedMinutes: 12,
    steps: [
      {
        id: 'step-1',
        title: t('List branches', 'فهرست شاخه‌ها'),
        body: t('See which branches exist.', 'ببینید چه شاخه‌هایی وجود دارند.'),
        commandSuggestions: ['git branch'],
      },
      {
        id: 'step-2',
        title: t('Create a branch', 'ساخت شاخه'),
        body: t('Create a branch for a new feature.', 'برای یک قابلیت جدید شاخه بسازید.'),
        commandSuggestions: ['git branch feature-login'],
      },
      {
        id: 'step-3',
        title: t('Switch branches', 'جابه‌جایی بین شاخه‌ها'),
        body: t('Move between your branches safely.', 'با خیال راحت بین شاخه‌ها جابه‌جا شوید.'),
        commandSuggestions: ['git switch feature-login'],
      },
    ],
    commandIds: ['git-branch', 'git-switch', 'git-checkout'],
    concept: {
      question: t('What is a Branch?', 'شاخه چیست؟'),
      answer: t(
        'A branch is an independent line of work. It lets you build a feature or try an idea without touching the stable history — then merge it back when it is ready.',
        'شاخه یک خط کاری مستقل است. با آن می‌توانید یک قابلیت بسازید یا ایده‌ای را امتحان کنید، بدون اینکه تاریخچه اصلی را تغییر دهید — و وقتی آماده شد آن را ادغام کنید.',
      ),
      whenToUse: t(
        'Start a branch for every new feature or fix; keep the main branch always working.',
        'برای هر قابلیت یا اصلاح جدید یک شاخه بسازید؛ شاخه main را همیشه سالم نگه دارید.',
      ),
    },
  },
  {
    id: 'remote-basics',
    slug: 'remote-basics',
    level: 'intermediate',
    pathId: 'intermediate-path',
    order: 1,
    title: t('Working with Remotes', 'کار با remotes'),
    summary: t(
      'Connect local history to GitHub with fetch, pull, and push.',
      'تاریخچه محلی را با fetch، pull و push به GitHub متصل کنید.',
    ),
    estimatedMinutes: 15,
    steps: [
      {
        id: 'step-1',
        title: t('Inspect remotes', 'بررسی remotes'),
        body: t(
          'List the remote connections of your repository.',
          'اتصال‌های remote مخزن را فهرست کنید.',
        ),
        commandSuggestions: ['git remote -v'],
      },
      {
        id: 'step-2',
        title: t('Fetch updates', 'دریافت به‌روزرسانی‌ها'),
        body: t(
          'Download remote history without merging.',
          'تاریخچه remote را بدون merge دانلود کنید.',
        ),
        commandSuggestions: ['git fetch'],
      },
    ],
    commandIds: ['git-remote', 'git-fetch', 'git-pull', 'git-push'],
    concept: {
      question: t('How does Git share work?', 'Git چگونه کارها را به اشتراک می‌گذارد؟'),
      answer: t(
        'A remote is a shared copy of the repository, usually on GitHub. push sends your commits there, fetch downloads new ones, and pull does both — keeping everyone in sync.',
        'remote یک کپی مشترک از مخزن است، معمولاً روی GitHub. دستور push کامیت‌های شما را می‌فرستد، fetch کامیت‌های جدید را می‌گیرد و pull هر دو را انجام می‌دهد — تا همه هماهنگ بمانند.',
      ),
      whenToUse: t(
        'Fetch or pull before you start working, and push when your commits are ready to share.',
        'قبل از شروع کار pull یا fetch کنید، و وقتی کامیت‌هایتان آماده اشتراک‌گذاری بود push کنید.',
      ),
    },
  },
  {
    id: 'undoing-mistakes',
    slug: 'undoing-mistakes',
    level: 'advanced',
    pathId: 'advanced-path',
    order: 1,
    title: t('Undoing Mistakes Safely', 'جبران اشتباه‌ها به‌شکل امن'),
    summary: t(
      'Use restore, revert, and reset — and know which one is destructive.',
      'با restore، revert و reset کار کنید — و بدانید کدام‌یک مخرب است.',
    ),
    estimatedMinutes: 18,
    steps: [
      {
        id: 'step-1',
        title: t('Restore a file', 'بازیابی فایل'),
        body: t(
          'Discard unstaged changes to one file.',
          'تغییرات unstaged یک فایل را کنار بگذارید.',
        ),
        commandSuggestions: ['git restore index.html'],
      },
      {
        id: 'step-2',
        title: t('Revert a commit', 'برگرداندن کامیت'),
        body: t(
          'Create a new commit that undoes an old one safely.',
          'یک کامیت جدید بسازید که یک کامیت قدیمی را امن برگرداند.',
        ),
        commandSuggestions: ['git revert HEAD'],
      },
    ],
    commandIds: ['git-restore', 'git-revert', 'git-reset'],
    concept: {
      question: t('How do you undo mistakes?', 'چگونه اشتباهات را برگردانیم؟'),
      answer: t(
        'Git offers several undo tools: restore discards local edits, revert records a new commit that cancels an old one, and reset moves the branch pointer. Each fits a different situation.',
        'Git ابزارهای مختلفی برای بازگرداندن دارد: restore تغییرات محلی را حذف می‌کند، revert یک کامیت جدید ثبت می‌کند که کامیت قبلی را خنثی می‌کند، و reset اشاره‌گر شاخه را جابه‌جا می‌کند. هر کدام برای موقعیتی خاص مناسب است.',
      ),
      whenToUse: t(
        'Revert shared commits (history stays honest); reset only local ones that nobody has seen yet.',
        'کامیت‌های به‌اشتراک‌گذاشته‌شده را revert کنید (تاریخچه سالم می‌ماند)؛ reset فقط برای کامیت‌های محلی که هنوز کسی ندیده است.',
      ),
    },
  },
];

export const MOCK_PATHS: ContentCatalog['paths'] = [
  {
    id: 'beginner-path',
    level: 'beginner',
    title: t('Beginner Path', 'مسیر مبتدی'),
    description: t(
      'From your first commit to confident branching.',
      'از اولین کامیت تا شاخه‌بندی مطمئن.',
    ),
    lessonIds: ['first-commit', 'checking-status', 'branches-intro'],
  },
  {
    id: 'intermediate-path',
    level: 'intermediate',
    title: t('Intermediate Path', 'مسیر متوسط'),
    description: t(
      'Remotes, merging, and daily workflows.',
      'remotes، merge و گردش‌کارهای روزمره.',
    ),
    lessonIds: ['remote-basics'],
  },
  {
    id: 'advanced-path',
    level: 'advanced',
    title: t('Advanced Path', 'مسیر پیشرفته'),
    description: t(
      'History rewriting, recovery, and precision tools.',
      'بازنویسی تاریخچه، بازیابی و ابزارهای دقیق.',
    ),
    lessonIds: ['undoing-mistakes'],
  },
];
