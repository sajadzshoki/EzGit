/**
 * Mock Git command documentation catalog (Phase 1 demonstration).
 *
 * Entries follow the `CommandDefinition` schema from `@ezgit/learning-engine`
 * (docs/LEARNING-SYSTEM.md §3). Counts per category match the official
 * dashboard UI reference: 2/4/3/4/2/4/3/3.
 */

import type { CommandCategory, CommandDefinition, LocalizedText } from '@ezgit/learning-engine';

const t = (en: string, fa: string): LocalizedText => ({ en, fa });

function cmd(
  id: string,
  name: string,
  category: CommandCategory,
  syntax: string,
  summary: LocalizedText,
  explanation: LocalizedText,
  whenToUse: LocalizedText,
  exampleCommand: string,
  exampleExpected: LocalizedText,
  expectedEffect: LocalizedText,
  relatedCommandIds: string[],
  relatedLessonIds: string[] = [],
  riskNotes?: LocalizedText[],
): CommandDefinition {
  return {
    id,
    name,
    category,
    syntax,
    summary,
    explanation,
    whenToUse,
    examples: [{ command: exampleCommand, explanation: summary, expected: exampleExpected }],
    expectedEffect,
    relatedCommandIds,
    relatedLessonIds,
    commonErrors: [],
    ...(riskNotes ? { riskNotes } : {}),
  };
}

export const MOCK_COMMANDS: CommandDefinition[] = [
  // Getting Started (2)
  cmd(
    'git-init',
    'git init',
    'getting-started',
    'git init [directory]',
    t('Create a new empty Git repository.', 'ایجاد یک مخزن Git خالی جدید.'),
    t(
      'git init adds a hidden .git folder that starts tracking history for the directory.',
      'git init یک پوشه مخفی .git اضافه می‌کند که تاریخچه پوشه را ثبت می‌کند.',
    ),
    t(
      'When starting a project that is not tracked by Git yet.',
      'هنگام شروع پروژه‌ای که هنوز با Git ثبت نشده است.',
    ),
    'git init',
    t(
      'Prints "Initialized empty Git repository in …/.git/".',
      'عبارت "Initialized empty Git repository in …/.git/" چاپ می‌شود.',
    ),
    t('Creates .git/; no commits yet.', 'پوشه .git/ ساخته می‌شود؛ هنوز کامیتی نیست.'),
    ['git-status', 'git-add', 'git-commit'],
  ),
  cmd(
    'git-config',
    'git config',
    'getting-started',
    'git config [--global] <key> <value>',
    t('Set your identity and Git preferences.', 'تنظیم هویت و ترجیحات Git.'),
    t(
      'Git reads configuration from system, global, and local levels. user.name and user.email label your commits.',
      'Git تنظیمات را از سطوح system، global و local می‌خواند. user.name و user.email کامیت‌های شما را امضا می‌کنند.',
    ),
    t('Once per machine, before your first commit.', 'یک‌بار در هر سیستم، پیش از اولین کامیت.'),
    'git config --global user.name "Sajad"',
    t(
      'Silent on success; git config --list shows the result.',
      'در موفقیت بی‌صدا است؛ git config --list نتیجه را نشان می‌دهد.',
    ),
    t('Updates configuration files only.', 'فقط فایل‌های تنظیمات را به‌روزرسانی می‌کند.'),
    ['git-commit'],
  ),

  // Basic Commands (4)
  cmd(
    'git-status',
    'git status',
    'basic',
    'git status',
    t(
      'Show which files are staged, modified, or untracked.',
      'نمایش اینکه کدام فایل‌ها staged، تغییرکرده یا untracked هستند.',
    ),
    t(
      'git status compares the working directory and the staging area against the latest commit. It never changes anything.',
      'git status پوشه کاری و ناحیه staging را با آخرین کامیت مقایسه می‌کند و هیچ‌چیز را تغییر نمی‌دهد.',
    ),
    t(
      'Before and after git add or git commit — whenever you feel lost.',
      'قبل و بعد از git add یا git commit — هر وقت گم شدید.',
    ),
    'git status',
    t(
      'Lists modified files, staged changes, and untracked files.',
      'فایل‌های تغییرکرده، تغییرات staged و فایل‌های untracked را فهرست می‌کند.',
    ),
    t('Read-only: nothing changes.', 'فقط خواندنی: هیچ‌چیز تغییر نمی‌کند.'),
    ['git-add', 'git-diff', 'git-log'],
    ['first-commit', 'checking-status'],
  ),
  cmd(
    'git-add',
    'git add',
    'basic',
    'git add <file|pattern|.',
    t(
      'Stage changes so they are included in the next commit.',
      'تغییرات را staged کنید تا در کامیت بعدی لحاظ شوند.',
    ),
    t(
      'git add copies the current version of files into the staging area (the snapshot Git will commit).',
      'git add نسخه فعلی فایل‌ها را به ناحیه staging می‌برد (snapshotای که Git کامیت می‌کند).',
    ),
    t(
      'When your change is ready to be recorded in a commit.',
      'وقتی تغییر شما آماده ثبت در یک کامیت است.',
    ),
    'git add index.html',
    t(
      'Silent on success; git status then shows "Changes to be committed".',
      'در موفقیت بی‌صدا است؛ سپس git status بخش Changes to be committed را نشان می‌دهد.',
    ),
    t(
      'Moves file versions into the staging area.',
      'نسخه فایل‌ها را به ناحیه staging منتقل می‌کند.',
    ),
    ['git-status', 'git-commit', 'git-diff'],
    ['first-commit', 'checking-status'],
  ),
  cmd(
    'git-commit',
    'git commit',
    'basic',
    'git commit -m "<message>"',
    t(
      'Record staged changes as a snapshot in history.',
      'ثبت تغییرات staged به‌عنوان یک snapshot در تاریخچه.',
    ),
    t(
      'A commit is a snapshot of your project at a specific point in time. It records the changes you have made to your files.',
      'کامیت یک snapshot از پروژه شما در یک لحظه مشخص است. تغییراتی را که در فایل‌ها داده‌اید ثبت می‌کند.',
    ),
    t(
      'Whenever you make a meaningful change to your project.',
      'هر وقت تغییر معناداری در پروژه می‌دهید.',
    ),
    'git commit -m "Initial commit"',
    t(
      'Prints the branch, short hash, and files changed.',
      'شاخه، hash کوتاه و فایل‌های تغییرکرده را چاپ می‌کند.',
    ),
    t('Adds one commit to the current branch.', 'یک کامیت به شاخه فعلی اضافه می‌کند.'),
    ['git-add', 'git-log', 'git-diff'],
    ['first-commit'],
  ),
  cmd(
    'git-diff',
    'git diff',
    'basic',
    'git diff [file]',
    t('Show line-by-line changes between states.', 'نمایش تغییرات خط‌به‌خط بین حالت‌ها.'),
    t(
      'git diff shows unstaged changes by default; --staged shows what is queued for the next commit.',
      'git diff به‌طور پیش‌فرض تغییرات unstaged را نشان می‌دهد؛ --staged موارد صف‌شده برای کامیت بعدی را.',
    ),
    t(
      'Before staging, to review exactly what you changed.',
      'قبل از staging، برای مرور دقیق تغییرات.',
    ),
    'git diff',
    t(
      'Prints a colored patch of added and removed lines.',
      'یک patch رنگی از خطوط اضافه و حذف‌شده چاپ می‌کند.',
    ),
    t('Read-only.', 'فقط خواندنی.'),
    ['git-status', 'git-add'],
    ['checking-status'],
  ),

  // History (3)
  cmd(
    'git-log',
    'git log',
    'history',
    'git log [--oneline]',
    t('Browse the commit history.', 'مرور تاریخچه کامیت‌ها.'),
    t(
      'git log lists commits from newest to oldest with author, date, and message.',
      'git log کامیت‌ها را از جدید به قدیم با نویسنده، تاریخ و پیام فهرست می‌کند.',
    ),
    t('To see what happened, and when.', 'برای دیدن اینکه چه اتفاقی افتاده و کی.'),
    'git log --oneline',
    t('One line per commit: short hash and message.', 'هر کامیت یک خط: hash کوتاه و پیام.'),
    t('Read-only.', 'فقط خواندنی.'),
    ['git-show', 'git-blame', 'git-diff'],
    ['first-commit'],
  ),
  cmd(
    'git-show',
    'git show',
    'history',
    'git show [commit]',
    t('Inspect one commit in detail.', 'بررسی جزئیات یک کامیت.'),
    t(
      'git show prints the commit message and the diff a specific commit introduced (HEAD by default).',
      'git show پیام کامیت و diff ایجادشده توسط یک کامیت مشخص را چاپ می‌کند (به‌طور پیش‌فرض HEAD).',
    ),
    t(
      'When you need the exact content of one snapshot.',
      'وقتی محتوای دقیق یک snapshot را لازم دارید.',
    ),
    'git show HEAD',
    t('Commit metadata followed by its patch.', 'متادیتای کامیت و سپس patch آن.'),
    t('Read-only.', 'فقط خواندنی.'),
    ['git-log', 'git-diff'],
  ),
  cmd(
    'git-blame',
    'git blame',
    'history',
    'git blame <file>',
    t(
      'See who last changed each line of a file.',
      'ببینید هر خط فایل را آخرین بار چه کسی تغییر داده است.',
    ),
    t(
      'git blame annotates every line with the commit and author that introduced it.',
      'git blame هر خط را با کامیت و نویسنده‌ای که آن را آورده مشخص می‌کند.',
    ),
    t('When investigating the origin of a bug.', 'هنگام ریشه‌یابی یک باگ.'),
    'git blame index.html',
    t(
      'Annotated listing of the file with hashes and authors.',
      'فهرست خط‌به‌خط فایل با hash و نویسنده.',
    ),
    t('Read-only.', 'فقط خواندنی.'),
    ['git-log', 'git-show'],
  ),

  // Branching (4)
  cmd(
    'git-branch',
    'git branch',
    'branching',
    'git branch [name]',
    t('List, create, or delete branches.', 'فهرست، ساخت یا حذف شاخه‌ها.'),
    t(
      'Branches let you develop features in isolation; each is an independent line of history.',
      'شاخه‌ها اجازه می‌دهند قابلیت‌ها را جدا توسعه دهید؛ هر شاخه یک خط مستقل از تاریخچه است.',
    ),
    t('Whenever you start a piece of work.', 'هر وقت شروع یک کار می‌کنید.'),
    'git branch feature-login',
    t(
      'Creates the branch silently; git branch lists them all.',
      'شاخه را بی‌صدا می‌سازد؛ git branch همه را فهرست می‌کند.',
    ),
    t(
      'Adds a branch pointer — no history changes.',
      'یک اشاره‌گر شاخه اضافه می‌کند؛ تغییری در تاریخچه نیست.',
    ),
    ['git-switch', 'git-checkout', 'git-merge'],
    ['branches-intro'],
  ),
  cmd(
    'git-switch',
    'git switch',
    'branching',
    'git switch <branch>',
    t('Move between branches.', 'جابه‌جایی بین شاخه‌ها.'),
    t(
      'git switch changes HEAD to the target branch and updates your files to match its snapshot.',
      'git switch را به شاخه هدف تغییر می‌دهد و فایل‌ها را با snapshot آن هماهنگ می‌کند.',
    ),
    t('To continue work on another branch.', 'برای ادامه کار روی شاخه دیگر.'),
    'git switch feature-login',
    t('Prints "Switched to branch …".', 'عبارت "Switched to branch …" چاپ می‌شود.'),
    t('Moves HEAD; working tree follows.', 'HEAD جابه‌جا می‌شود؛ پوشه کاری دنبال می‌کند.'),
    ['git-branch', 'git-checkout', 'git-merge'],
    ['branches-intro'],
  ),
  cmd(
    'git-checkout',
    'git checkout',
    'branching',
    'git checkout <branch|file>',
    t(
      'Switch branches or restore files (legacy Swiss knife).',
      'جابه‌جایی شاخه‌ها یا بازیابی فایل‌ها (ابزار قدیمی چندکاره).',
    ),
    t(
      'git checkout predates git switch and git restore; it can change branches or overwrite files.',
      'git checkout قدیمی‌تر از git switch و git restore است؛ می‌تواند شاخه عوض کند یا فایل‌ها را بازنویسی کند.',
    ),
    t('In older tutorials and scripts.', 'در آموزش‌ها و اسکریپت‌های قدیمی‌تر.'),
    'git checkout feature-login',
    t('Same as git switch for branches.', 'برای شاخه‌ها مانند git switch.'),
    t('Moves HEAD or overwrites files.', 'HEAD را جابه‌جا یا فایل‌ها را بازنویسی می‌کند.'),
    ['git-switch', 'git-restore'],
    ['branches-intro'],
    [
      t(
        'git checkout <file> overwrites local changes without asking — prefer git restore.',
        'git checkout <file> تغییرات محلی را بدون پرسش بازنویسی می‌کند — git restore را ترجیح دهید.',
      ),
    ],
  ),
  cmd(
    'git-worktree',
    'git worktree',
    'branching',
    'git worktree add <path> [branch]',
    t('Check out multiple branches at the same time.', 'چند شاخه را هم‌زمان checkout کنید.'),
    t(
      'A worktree is a second working directory attached to the same repository.',
      'worktree یک پوشه کاری دوم است که به همان مخزن متصل است.',
    ),
    t('When you need two branches checked out in parallel.', 'وقتی دو شاخه را موازی نیاز دارید.'),
    'git worktree add ../hotfix hotfix',
    t(
      'Creates the linked directory and checks the branch out.',
      'پوشه متصل را می‌سازد و شاخه را checkout می‌کند.',
    ),
    t(
      'Adds a working directory; history untouched.',
      'یک پوشه کاری اضافه می‌کند؛ تاریخچه دست‌نخورده می‌ماند.',
    ),
    ['git-branch', 'git-switch'],
  ),

  // Merging (2)
  cmd(
    'git-merge',
    'git merge',
    'merging',
    'git merge <branch>',
    t('Combine another branch into the current one.', 'ترکیب شاخه دیگر در شاخه فعلی.'),
    t(
      'git merge joins histories; fast-forward when possible, otherwise it creates a merge commit.',
      'git merge تاریخچه‌ها را می‌پیوندد؛ در صورت امکان fast-forward، وگرنه یک کامیت merge می‌سازد.',
    ),
    t(
      'When a feature is ready to join your main line.',
      'وقتی قابلیتی آماده پیوستن به خط اصلی است.',
    ),
    'git merge feature-login',
    t(
      'Prints the merge summary or conflicts to resolve.',
      'خلاصه merge یا تعارض‌ها برای حل‌کردن چاپ می‌شود.',
    ),
    t(
      'Adds the other branch history to the current branch.',
      'تاریخچه شاخه دیگر را به شاخه فعلی اضافه می‌کند.',
    ),
    ['git-branch', 'git-switch', 'git-rebase'],
  ),
  cmd(
    'git-rebase',
    'git rebase',
    'merging',
    'git rebase <base>',
    t('Replay your commits on top of another branch.', 'پخش مجدد کامیت‌های شما روی شاخه دیگر.'),
    t(
      'Rebase produces a linear history by re-creating your commits on a new base.',
      'rebase با بازسازی کامیت‌ها روی پایه جدید، تاریخچه خطی می‌سازد.',
    ),
    t(
      'Before merging a feature, to keep history tidy.',
      'قبل از merge قابلیت، برای تمیز نگه‌داشتن تاریخچه.',
    ),
    'git rebase main',
    t(
      'Replays each commit; conflicts pause the process.',
      'هر کامیت را پخش می‌کند؛ تعارض‌ها فرایند را متوقف می‌کنند.',
    ),
    t(
      'Rewrites commit hashes of the rebased branch.',
      'hash کامیت‌های شاخه rebased شده را بازنویسی می‌کند.',
    ),
    ['git-merge', 'git-reset', 'git-reflog'],
    [],
    [
      t(
        'Rebase rewrites history — never rebase commits that are already pushed and shared.',
        'rebase تاریخچه را بازنویسی می‌کند — کامیت‌های push‌شده و مشترک را هرگز rebase نکنید.',
      ),
    ],
  ),

  // Remote (4)
  cmd(
    'git-remote',
    'git remote',
    'remote',
    'git remote -v',
    t('List the remote connections of a repository.', 'فهرست اتصال‌های remote یک مخزن.'),
    t(
      'A remote is a named reference to a repository hosted elsewhere (usually origin on GitHub).',
      'remote یک مرجع نام‌گذاری‌شده به مخزنی جای دیگر است (معمولا origin روی GitHub).',
    ),
    t('To confirm where fetch and push go.', 'برای اطمینان از مقصد fetch و push.'),
    'git remote -v',
    t('Shows remote names and URLs.', 'نام remoteها و URLها را نشان می‌دهد.'),
    t('Read-only.', 'فقط خواندنی.'),
    ['git-fetch', 'git-pull', 'git-push'],
    ['remote-basics'],
  ),
  cmd(
    'git-fetch',
    'git fetch',
    'remote',
    'git fetch [remote]',
    t('Download remote history without merging.', 'دانلود تاریخچه remote بدون merge.'),
    t(
      'git fetch updates your remote-tracking branches only; your working branches stay untouched.',
      'git fetch فقط شاخه‌های remote-tracking را به‌روز می‌کند؛ شاخه‌های کاری شما دست‌نخورده می‌مانند.',
    ),
    t('Before reviewing what changed on GitHub.', 'قبل از مرور تغییرات GitHub.'),
    'git fetch',
    t('Prints the fetched branch summary.', 'خلاصه شاخه‌های دریافت‌شده را چاپ می‌کند.'),
    t('Updates remote-tracking references only.', 'فقط مراجع remote-tracking را به‌روز می‌کند.'),
    ['git-pull', 'git-remote', 'git-merge'],
    ['remote-basics'],
  ),
  cmd(
    'git-pull',
    'git pull',
    'remote',
    'git pull [remote] [branch]',
    t('Fetch and merge remote changes in one step.', 'دریافت و merge تغییرات remote در یک قدم.'),
    t(
      'git pull is git fetch followed by git merge (or rebase with --rebase).',
      'git pull معادل git fetch و سپس git merge است (یا rebase با --rebase).',
    ),
    t('To update your branch with teammates work.', 'برای به‌روزرسانی شاخه با کار هم‌تیمی‌ها.'),
    'git pull',
    t(
      'Merges the tracking branch; may create a merge commit.',
      'شاخه tracking را merge می‌کند؛ ممکن است کامیت merge بسازد.',
    ),
    t(
      'Updates the current branch with remote history.',
      'شاخه فعلی را با تاریخچه remote به‌روز می‌کند.',
    ),
    ['git-fetch', 'git-merge', 'git-push'],
    ['remote-basics'],
  ),
  cmd(
    'git-push',
    'git push',
    'remote',
    'git push [remote] [branch]',
    t('Upload your commits to a remote repository.', 'بارگذاری کامیت‌های شما در مخزن remote.'),
    t(
      'git push publishes committed history; uncommitted or unpushed work stays local.',
      'git push تاریخچه کامیت‌شده را منتشر می‌کند؛ کار commit نشده محلی می‌ماند.',
    ),
    t(
      'When your commits are ready to share on GitHub.',
      'وقتی کامیت‌های شما آماده اشتراک در GitHub هستند.',
    ),
    'git push',
    t('Prints the pushed branch summary.', 'خلاصه شاخه push‌شده را چاپ می‌کند.'),
    t('Adds local commits to the remote branch.', 'کامیت‌های محلی را به شاخه remote اضافه می‌کند.'),
    ['git-pull', 'git-fetch', 'git-remote'],
    ['remote-basics'],
    [
      t(
        'Pushing publishes history to a PUBLIC tutorial repository — never push secrets.',
        'push تاریخچه را در مخزن عمومی آموزشی منتشر می‌کند — هرگز secret نفرستید.',
      ),
    ],
  ),

  // Undoing Changes (3)
  cmd(
    'git-restore',
    'git restore',
    'undoing-changes',
    'git restore <file>',
    t('Discard unstaged local changes to a file.', 'کنارگذاشتن تغییرات unstaged یک فایل.'),
    t(
      'git restore overwrites the working file with the staged or committed version.',
      'git restore فایل کاری را با نسخه staged یا کامیت‌شده بازنویسی می‌کند.',
    ),
    t(
      'When a change went wrong and is not staged yet.',
      'وقتی تغییری خراب شده و هنوز staged نشده است.',
    ),
    'git restore index.html',
    t(
      'Silent; the file returns to its last snapshot.',
      'بی‌صدا؛ فایل به آخرین snapshot برمی‌گردد.',
    ),
    t('Overwrites local file content.', 'محتوای فایل محلی را بازنویسی می‌کند.'),
    ['git-checkout', 'git-reset', 'git-revert'],
    ['undoing-mistakes'],
    [
      t(
        'Discarded work cannot be recovered — restore is destructive locally.',
        'کار کنارگذاشته‌شده قابل بازیابی نیست — restore در سطح محلی مخرب است.',
      ),
    ],
  ),
  cmd(
    'git-revert',
    'git revert',
    'undoing-changes',
    'git revert <commit>',
    t(
      'Undo a commit by adding a new, opposite commit.',
      'برگرداندن یک کامیت با افزودن یک کامیت معکوس جدید.',
    ),
    t(
      'Revert is the safe undo: history stays intact and the undo itself is a commit.',
      'revert برگردان امن است: تاریخچه دست‌نخورده می‌ماند و خود برگرداندن یک کامیت است.',
    ),
    t(
      'When a pushed change must be undone publicly.',
      'وقتی تغییر push‌شده باید به‌شکل عمومی برگردد.',
    ),
    'git revert HEAD',
    t(
      'Opens a revert commit with an explanatory message.',
      'یک کامیت revert با پیام توضیحی می‌سازد.',
    ),
    t(
      'Adds one new commit that cancels the old one.',
      'یک کامیت جدید اضافه می‌کند که کامیت قدیمی را خنثی می‌کند.',
    ),
    ['git-reset', 'git-restore'],
    ['undoing-mistakes'],
  ),
  cmd(
    'git-reset',
    'git reset',
    'undoing-changes',
    'git reset [--soft|--mixed|--hard] <commit>',
    t(
      'Move the branch pointer — optionally discard work.',
      'جابه‌جایی اشاره‌گر شاخه — در صورت نیاز با دورریختن کار.',
    ),
    t(
      'Reset rewrites where the current branch points; --hard also overwrites files.',
      'reset جایی را که شاخه فعلی اشاره می‌کند تغییر می‌دهد؛ --hard فایل‌ها را هم بازنویسی می‌کند.',
    ),
    t('To reshape local, unpushed history.', 'برای شکل‌دادن به تاریخچه محلی و push‌نشده.'),
    'git reset --soft HEAD~1',
    t(
      'The branch moves back one commit; changes stay staged.',
      'شاخه یک کامیت عقب می‌رود؛ تغییرات staged می‌مانند.',
    ),
    t(
      'Rewrites the branch pointer; --hard destroys local changes.',
      'اشاره‌گر شاخه را بازنویسی می‌کند؛ --hard تغییرات محلی را نابود می‌کند.',
    ),
    ['git-revert', 'git-restore', 'git-reflog'],
    ['undoing-mistakes'],
    [
      t(
        'git reset --hard is destructive and cannot be undone without the reflog.',
        'git reset --hard مخرب است و بدون reflog قابل برگشت نیست.',
      ),
    ],
  ),

  // Advanced (3)
  cmd(
    'git-stash',
    'git stash',
    'advanced',
    'git stash [pop]',
    t('Temporarily shelve uncommitted work.', 'کنارگذاشتن موقت کار commit‌نشده.'),
    t(
      'Stash saves a dirty working tree so you can switch context, then restores it later.',
      'stash پوشه کاری کثیف را ذخیره می‌کند تا زمینه عوض کنید و بعدا برگردانید.',
    ),
    t(
      'When an urgent task interrupts half-done work.',
      'وقتی کار فوری، کار نیمه‌تمام را قطع می‌کند.',
    ),
    'git stash',
    t('Prints the saved stash reference.', 'مرجع stash ذخیره‌شده را چاپ می‌کند.'),
    t(
      'Clears the working tree; work is stored aside.',
      'پوشه کاری را خالی می‌کند؛ کار کنار گذاشته می‌شود.',
    ),
    ['git-switch', 'git-status'],
  ),
  cmd(
    'git-tag',
    'git tag',
    'advanced',
    'git tag <name> [commit]',
    t('Label a commit with a memorable name.', 'نام‌گذاری یک کامیت با نامی به‌یادماندنی.'),
    t(
      'Tags mark releases (v1.0.0) and point at a commit permanently.',
      'tagها نسخه‌ها (v1.0.0) را مشخص می‌کنند و به‌طور ثابت به یک کامیت اشاره دارند.',
    ),
    t(
      'When a state of the project should be easy to find.',
      'وقتی حالتی از پروژه باید به‌آسانی پیدا شود.',
    ),
    'git tag v1.0.0',
    t(
      'Silent on success; git tag lists all tags.',
      'در موفقیت بی‌صدا؛ git tag همه tagها را فهرست می‌کند.',
    ),
    t('Adds a reference to an existing commit.', 'یک مرجع به کامیت موجود اضافه می‌کند.'),
    ['git-log', 'git-push'],
  ),
  cmd(
    'git-cherry-pick',
    'git cherry-pick',
    'advanced',
    'git cherry-pick <commit>',
    t('Copy one specific commit onto the current branch.', 'کپی یک کامیت مشخص روی شاخه فعلی.'),
    t(
      'Cherry-pick re-creates a single commit on another branch without merging everything.',
      'cherry-pick یک کامیت تنها را بدون merge کردن همه‌چیز روی شاخه دیگر بازسازی می‌کند.',
    ),
    t('To ship one fix to a release branch.', 'برای ارسال یک رفع به شاخه انتشار.'),
    'git cherry-pick a1b2c3d',
    t('Applies the commit; a new hash is created.', 'کامیت اعمال می‌شود؛ hash جدیدی ساخته می‌شود.'),
    t('Adds a copied commit to the current branch.', 'یک کامیت کپی‌شده به شاخه فعلی اضافه می‌کند.'),
    ['git-rebase', 'git-merge'],
    [],
    [
      t(
        'The same change then exists twice — avoid pushing both copies to one branch.',
        'سپس یک تغییر دو بار وجود دارد — از push هر دو نسخه در یک شاخه پرهیز کنید.',
      ),
    ],
  ),
];

export const CATEGORY_ORDER: CommandCategory[] = [
  'getting-started',
  'basic',
  'history',
  'branching',
  'merging',
  'remote',
  'undoing-changes',
  'advanced',
];
