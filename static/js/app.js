const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let me = null, cam = null, sendTimer = null;
let allBranchEvents = [];
let allBranchScrimmages = [];
let draftAvatarUrl = '', draftBannerUrl = '', draftCategory = '', draftGame = '';

const CATEGORY_GAMES = {
  Sports: ['Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Track & Field'],
  eSports: ['Mobile Legends (MLBB)', 'Call of Duty: Mobile (CODM)', 'Valorant', 'League of Legends', 'Tekken'],
  'Knowledge Games': ['ThinkQuest', 'Quiz Bee', 'Codefest', 'Debate', 'General Trivia'],
  'Board Games': ['Chess', 'Checkers', 'Scrabble', 'Word Factory', 'Game of the Generals']
};

const roleNames = {
  admin: 'Branch Administrator',
  student: 'Student',
  representative: 'Group Representative',
  operator: 'Livestream Operator'
};

function toast(message) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = message;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}


/* STI CHAMP static prototype adapter.
   No server, Python, Rust, or database is used. Demo state is stored in this browser. */
const STATIC_BRANCHES = [
  'STI College Davao',
  'STI College Tagum',
  'STI College Cagayan de Oro',
  'STI College General Santos'
];
const STATIC_EVENTS = [
  {id:1,title:'STI Davao Intramurals 2027',category:'Intramurals',branch:'STI College Davao',event_date:'2027-01-22T08:00',venue:'STI College Davao Campus',details:'A school-wide sports celebration featuring friendly competitions, team activities, and campus spirit.',status:'Scheduled'},
  {id:2,title:'STI Tagum Cyber & Sports Cup 2027',category:'Sports & eSports',branch:'STI College Tagum',event_date:'2027-02-05T09:00',venue:'STI College Tagum - Covered Court',details:'Branch-wide basketball, volleyball, and eSports qualifiers for Tagum student teams.',status:'Scheduled'},
  {id:3,title:'STI CDO ThinkQuest & Arena 2027',category:'Knowledge & Board Games',branch:'STI College Cagayan de Oro',event_date:'2027-02-14T10:00',venue:'STI College Cagayan de Oro - Auditorium',details:'Quiz bee, chess, and digital strategy challenges hosted by the Cagayan de Oro campus.',status:'Scheduled'},
  {id:4,title:'STI GenSan Champions Invitational 2027',category:'Intramurals',branch:'STI College General Santos',event_date:'2027-02-20T08:30',venue:'STI College General Santos - Campus Grounds',details:'Annual branch tournament bringing together athletes, clubs, and student representatives.',status:'Scheduled'}
];
const DEMO_USER = {
  id:1, school_id:'202600123', name:'Juan Dela Cruz', role:'student',
  branch:'STI College Davao', team:'', nickname:'', avatar_url:'',
  banner_url:'preset:royal-gold', applied_category:'eSports',
  applied_game:'Mobile Legends (MLBB)'
};
const STATIC_USERS = [
  DEMO_USER,
  {id:2,school_id:'202600124',name:'Maria Santos',role:'student',branch:'STI College Davao',team:'Davao Phoenix'},
  {id:3,school_id:'202600125',name:'Paolo Reyes',role:'student',branch:'STI College Davao',team:'Davao Phoenix'},
  {id:4,school_id:'202600126',name:'Angela Cruz',role:'student',branch:'STI College Tagum',team:'Tagum Titans'}
];
const staticRead = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; } };
const staticWrite = (key,value) => localStorage.setItem(key,JSON.stringify(value));
function staticCurrentUser(){ return staticRead('sti_champ_user'); }
function staticEvents(){ return staticRead('sti_champ_events') || STATIC_EVENTS; }
function staticScrimmages(){ return staticRead('sti_champ_scrimmages') || []; }
async function api(url, opts = {}) {
  const method=(opts.method || 'GET').toUpperCase();
  let body={};
  try { body=opts.body ? JSON.parse(opts.body) : {}; } catch (_) {}
  const path=url.split('?')[0];
  const current=staticCurrentUser();
  if(path==='/api/me') return {user:current};
  if(path==='/api/login' && method==='POST') {
    const schoolId=String(body.school_id || '').trim().toUpperCase();
    const password=String(body.password || '');
    const savedPassword=staticRead('sti_champ_demo_password') || 'SchoolPass12345';
    if(schoolId!=='202600123' || password!==savedPassword) {
      throw new Error('Incorrect School ID or password. Use the demo credentials shown in the project README.');
    }
    const saved=staticRead('sti_champ_profile') || {};
    const user={...DEMO_USER,...saved};
    staticWrite('sti_champ_user',user);
    return {user};
  }
  if(path==='/api/logout' && method==='POST') {
    localStorage.removeItem('sti_champ_user');
    return {ok:true};
  }
  if(path==='/api/dashboard') {
    if(!current) throw new Error('Please sign in first.');
    const events=staticEvents();
    const branchEvents=events.filter(e=>e.branch===current.branch);
    return {events:branchEvents,all_events:events,branches:STATIC_BRANCHES,
      scrimmages:staticScrimmages().filter(s=>s.branch===current.branch || s.opponent_branch===current.branch),
      registrations:0,stream:false,leaderboard:[],branch:current.branch};
  }
  if(path==='/api/events') {
    if(!current) throw new Error('Please sign in first.');
    return {events:staticEvents(),user_branch:current.branch};
  }
  if(path==='/api/branches') {
    if(!current) throw new Error('Please sign in first.');
    return {branches:STATIC_BRANCHES.map(name=>({name,student_count:STATIC_USERS.filter(u=>u.branch===name).length}))};
  }
  if(path.startsWith('/api/branches/') && path.endsWith('/students')) {
    if(!current) throw new Error('Please sign in first.');
    const branch=decodeURIComponent(path.slice('/api/branches/'.length,-'/students'.length));
    return {branch,students:STATIC_USERS.filter(u=>u.branch===branch).map(u=>({name:u.name,team:u.team||''}))};
  }
  if(path.startsWith('/api/branches/') && path.endsWith('/standings')) {
    if(!current) throw new Error('Please sign in first.');
    const branch=decodeURIComponent(path.slice('/api/branches/'.length,-'/standings'.length));
    return {branch,category:'All',game:'All',standings:[]};
  }
  if(path==='/api/account/profile' && method==='POST') {
    if(!current) throw new Error('Please sign in first.');
    const updated={...current,nickname:body.nickname || '',avatar_url:body.avatar_url || '',
      banner_url:body.banner_url || 'preset:cyber-blue',
      applied_category:body.applied_category || '',applied_game:body.applied_game || ''};
    staticWrite('sti_champ_profile',updated); staticWrite('sti_champ_user',updated);
    return {user:updated,message:'Profile saved on this browser.'};
  }
  if(path==='/api/password/change' && method==='POST') {
    if(!current) throw new Error('Please sign in first.');
    const savedPassword=staticRead('sti_champ_demo_password') || 'SchoolPass12345';
    if(body.current_password!==savedPassword) throw new Error('Your current password is incorrect.');
    if(!body.new_password) throw new Error('Enter a new password.');
    if(body.new_password!==body.confirm_password) throw new Error('New passwords do not match.');
    staticWrite('sti_champ_demo_password',body.new_password);
    return {message:'Password updated for this browser prototype.'};
  }
  if(path==='/api/stream/status') return {live:false,recordings:[]};
  throw new Error('This feature is not available in the static prototype.');
}


function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function formatEventDate(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { day: '--', month: 'TBA', monthYear: 'TO BE ANNOUNCED', full: value || 'Date to be announced' };
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = parsed.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const monthLong = parsed.toLocaleString('en-US', { month: 'long' }).toUpperCase();
  const year = parsed.getFullYear();
  const fullDate = parsed.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  const fullTime = parsed.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });
  return { day, month, monthYear: `${monthLong} ${year}`, full: `${fullDate} · ${fullTime}` };
}

function renderAvatarElement(el, user, overrideUrl) {
  if (!el || !user) return;
  const imgUrl = overrideUrl !== undefined ? overrideUrl : (user.avatar_url || '');
  const initial = ((user.nickname || user.name || 'U').trim()[0] || 'U').toUpperCase();
  if (imgUrl && imgUrl.startsWith('data:image/')) {
    el.innerHTML = `<img src="${imgUrl}" alt="Profile picture">`;
    el.classList.add('has-image');
  } else {
    el.textContent = initial;
    el.classList.remove('has-image');
  }
}

function renderBannerElement(el, bannerVal) {
  if (!el) return;
  el.classList.remove('preset-cyber-blue', 'preset-royal-gold', 'preset-horizon-grid');
  if (bannerVal && bannerVal.startsWith('data:image/')) {
    el.style.backgroundImage = `linear-gradient(180deg, rgba(4, 11, 24, 0.12), rgba(4, 11, 24, 0.72)), url("${bannerVal}")`;
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
  } else {
    el.style.backgroundImage = '';
    el.style.backgroundSize = '';
    el.style.backgroundPosition = '';
    const presetClass = bannerVal === 'preset:royal-gold'
      ? 'preset-royal-gold'
      : bannerVal === 'preset:horizon-grid'
        ? 'preset-horizon-grid'
        : 'preset-cyber-blue';
    el.classList.add(presetClass);
  }
  $$('[data-banner-preset]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bannerPreset === (bannerVal || 'preset:cyber-blue'));
  });
}

function syncProfileFormState() {
  if (!me) return;
  draftAvatarUrl = me.avatar_url || '';
  draftBannerUrl = me.banner_url || 'preset:cyber-blue';
  draftCategory = me.applied_category || '';
  draftGame = me.applied_game || '';

  const nickInput = $('#nicknameInput');
  if (nickInput) nickInput.value = me.nickname || '';

  renderBannerElement($('#accountBannerPreview'), draftBannerUrl);
  renderAvatarElement($('#accountAvatar'), me, draftAvatarUrl);
  updateCategoryButtons(draftCategory, draftGame);
}

function renderGameChoices(category, selectedGame) {
  const section = $('#gamePickerSection');
  const title = $('#gamePickerTitle');
  const grid = $('#gameChoicesGrid');
  if (!section || !grid) return;

  const games = CATEGORY_GAMES[category] || [];
  if (!category || !games.length) {
    section.classList.add('hidden');
    grid.innerHTML = '';
    draftGame = '';
    return;
  }

  section.classList.remove('hidden');
  if (title) title.textContent = `Select What You Are Playing (${category}):`;
  draftGame = games.includes(selectedGame) ? selectedGame : '';

  grid.innerHTML = games.map(game => {
    const isSelected = game === draftGame;
    return `<button class="game-choice cyber-box ${isSelected ? 'selected' : ''}" type="button" data-apply-game="${escapeHtml(game)}" aria-checked="${isSelected ? 'true' : 'false'}">
      <strong>${escapeHtml(game)}</strong>
      <span>${escapeHtml(category)}</span>
    </button>`;
  }).join('');

  $$('[data-apply-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.applyGame;
      draftGame = draftGame === val ? '' : val;
      renderGameChoices(draftCategory, draftGame);
    });
  });
}

function updateCategoryButtons(category, preservedGame = '') {
  draftCategory = category || '';
  $$('[data-apply-category]').forEach(btn => {
    const selected = btn.dataset.applyCategory === draftCategory;
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-checked', selected ? 'true' : 'false');
  });
  renderGameChoices(draftCategory, preservedGame);
}

function applyUserToUI() {
  if (!me) return;
  const displayName = me.nickname ? me.nickname : me.name;
  $('#sideBranch').textContent = (me.branch || 'STI BRANCH').toUpperCase();
  const topBranch = $('#topBranch');
  if (topBranch) topBranch.textContent = me.branch || 'STI Branch';

  $('#sideRole').textContent = roleNames[me.role] || me.role;
  $('#userName').textContent = displayName;
  $('#userRole').textContent = roleNames[me.role] || me.role;
  $('#welcomeName').textContent = displayName;
  renderAvatarElement($('#avatar'), me);

  $('#accountName').textContent = me.name;
  const nickDisplay = $('#accountNicknameDisplay');
  if (nickDisplay) {
    nickDisplay.textContent = me.nickname ? `@${me.nickname}` : 'No nickname set yet';
  }
  $('#accountId').textContent = me.school_id;
  $('#accountRole').textContent = roleNames[me.role] || me.role;
  $('#accountBranch').textContent = me.branch;
  $('#accountTeam').textContent = me.team || 'Not assigned';

  const catText = me.applied_category
    ? (me.applied_game ? `${me.applied_category} · ${me.applied_game}` : me.applied_category)
    : 'Not selected';
  const catVal = $('#accountCategoryValue');
  if (catVal) catVal.textContent = catText;

  const appliedBadge = $('#accountAppliedDisplay');
  if (appliedBadge) {
    appliedBadge.textContent = me.applied_category
      ? (me.applied_game ? `Applied: ${me.applied_category} — ${me.applied_game}` : `Applied: ${me.applied_category}`)
      : 'No competition applied yet';
    appliedBadge.classList.toggle('active', Boolean(me.applied_category));
  }

  syncProfileFormState();
}

function renderEventCard(e, isHomeBranch) {
  const dt = formatEventDate(e.event_date);
  const branchLabel = (e.branch || 'STI Branch').toUpperCase();
  const homeTag = isHomeBranch ? '<span class="home-branch-badge">YOUR BRANCH</span>' : '';
  return `<article class="event-feature cyber-box">
    <div class="event-date-block"><strong>${escapeHtml(dt.day)}</strong><span>${escapeHtml(dt.month)}</span></div>
    <div class="event-feature-content">
      <div class="event-kicker-row">
        <span class="event-category">${escapeHtml((e.category || 'EVENT').toUpperCase())} · ${escapeHtml(branchLabel)}</span>
        ${homeTag}
      </div>
      <h3>${escapeHtml(e.title)}</h3>
      <p>${escapeHtml(e.details || '')}</p>
      <div class="event-meta">
        <span>${escapeHtml(dt.full)}</span>
        <span>${escapeHtml(e.venue || 'Venue to be announced')}</span>
      </div>
    </div>
    <span class="status-pill online">${escapeHtml(e.status || 'Upcoming')}</span>
  </article>`;
}

function renderEventsSection() {
  if (!me) return;
  const events = [...allBranchEvents].sort((a, b) =>
    new Date(a.event_date) - new Date(b.event_date)
  );
  const list = $('#eventsList');
  if (list) {
    list.innerHTML = events.length
      ? events.map(event => renderEventCard(event, event.branch === me.branch)).join('')
      : '<div class="panel empty"><b>No upcoming events</b><span>There are no STI events scheduled yet.</span></div>';
  }
  const scrimList = $('#scrimmageScheduleList');
  if (scrimList) {
    const schedules = [...allBranchScrimmages].filter(s => String(s.status || '').toLowerCase() === 'confirmed' && new Date(s.event_date).getTime() >= Date.now())
      .sort((a,b) => new Date(a.event_date) - new Date(b.event_date));
    scrimList.innerHTML = schedules.length ? schedules.map(s => {
      const dt = formatEventDate(s.event_date);
      return `<article class="event-feature cyber-box"><div class="event-date-block"><strong>${escapeHtml(dt.day)}</strong><span>${escapeHtml(dt.month)}</span></div><div class="event-feature-content"><div class="event-kicker-row"><span class="event-category">SCRIMMAGE · ${escapeHtml(s.category || 'Competition')}</span><span class="status-pill online">${escapeHtml(s.status || 'Scheduled')}</span></div><h3>${escapeHtml(s.branch || 'STI Branch')} vs ${escapeHtml(s.opponent_branch || s.opponent || 'Opponent')}</h3><p>${escapeHtml(s.mode || 'Match')} · ${escapeHtml(s.venue || 'Venue to be announced')} · ${escapeHtml(dt.full)}</p></div></article>`;
    }).join('') : '<div class="panel empty"><b>No confirmed scrimmage schedules</b><span>Accepted and scheduled matches will appear here.</span></div>';
  }
}

function showPage(name) {
  const pages = { overview: 'overviewPage', events: 'eventsPage', account: 'accountPage', livestream: 'livestreamPage', branches: 'branchesPage' };
  Object.entries(pages).forEach(([key, id]) => {
    const el = $('#' + id);
    if (!el) return;
    const isActive = key === name;
    el.classList.toggle('hidden', !isActive);
    if (isActive) {
      el.classList.remove('page-enter');
      void el.offsetWidth;
      el.classList.add('page-enter');
    }
  });
  $$('.nav[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === name));
  const titles = { overview: 'Branch Overview', account: 'My Account', events: 'Events & Intramurals', livestream: 'Livestreams', branches: 'Branches' };
  $('#pageTitle').textContent = titles[name] || 'Branch Overview';
  $('#crumb').textContent = (name || 'overview').toUpperCase();
  if (name === 'overview' || name === 'events') loadDashboard();
  if (name === 'livestream') refreshStreamPanel();
  if (name === 'branches') loadBranchesPage();
}

function showApp() {
  $('#auth').classList.add('hidden');
  $('#app').classList.remove('hidden');
  applyUserToUI();
  const roleActions = $('#roleActions');
  if (roleActions) roleActions.innerHTML = '';
  showPage('overview');
  setupStreamPanel();
}

async function loadDashboard() {
  try {
    const [d, evData] = await Promise.all([
      api('/api/dashboard'),
      api('/api/events').catch(() => null)
    ]);
    $('#eventCount').textContent = d.events.length;
    allBranchScrimmages = Array.isArray(d.scrimmages) ? d.scrimmages : [];
    const next = $('#nextEvents');
    if (next) {
      next.innerHTML = d.events.length
        ? d.events.slice(0, 3).map(e => {
            const dt = formatEventDate(e.event_date);
            return `<div class="upcoming-item">
              <div>
                <b>${escapeHtml(e.title)}</b>
                <span>${escapeHtml(e.category || 'Event')} · ${escapeHtml(dt.full)}</span>
                <small>${escapeHtml(e.venue || 'Venue to be announced')}</small>
              </div>
              <span class="status-pill online">${escapeHtml(e.status || 'Scheduled')}</span>
            </div>`;
          }).join('')
        : '<div class="empty"><b>No upcoming events</b><span>There are no events scheduled for this branch yet.</span></div>';
    }

    if (evData && Array.isArray(evData.events)) {
      allBranchEvents = evData.events;
    } else {
      allBranchEvents = d.all_events || d.events || [];
    }
    renderEventsSection();
  } catch (e) {
    if (e.message.includes('sign in')) {
      me = null;
      $('#app').classList.add('hidden');
      $('#auth').classList.remove('hidden');
    } else {
      toast(e.message);
    }
  }
}

function readImageAsDataUrl(file, maxW, maxH) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

$$('.nav[data-page]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.page)));
$$('[data-open-events]').forEach(button => button.addEventListener('click', () => showPage('events')));
$$('[data-open-page]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.openPage)));

$$('[data-apply-category]').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.applyCategory;
    if (draftCategory === val) {
      updateCategoryButtons('', '');
    } else {
      updateCategoryButtons(val, '');
    }
  });
});


$$('[data-banner-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    draftBannerUrl = btn.dataset.bannerPreset;
    const bannerInput = $('#bannerUpload');
    if (bannerInput) bannerInput.value = '';
    renderBannerElement($('#accountBannerPreview'), draftBannerUrl);
  });
});

const avatarUpload = $('#avatarUpload');
if (avatarUpload) {
  avatarUpload.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      draftAvatarUrl = await readImageAsDataUrl(file, 320, 320);
      renderAvatarElement($('#accountAvatar'), me, draftAvatarUrl);
      toast('Profile picture ready. Click Save Profile to apply.');
    } catch (err) {
      toast(err.message);
    }
  });
}

const bannerUpload = $('#bannerUpload');
if (bannerUpload) {
  bannerUpload.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      draftBannerUrl = await readImageAsDataUrl(file, 1280, 420);
      renderBannerElement($('#accountBannerPreview'), draftBannerUrl);
      toast('Banner image ready. Click Save Profile to apply.');
    } catch (err) {
      toast(err.message);
    }
  });
}

const clearAvatarBtn = $('#clearAvatarBtn');
if (clearAvatarBtn) {
  clearAvatarBtn.addEventListener('click', () => {
    draftAvatarUrl = '';
    if (avatarUpload) avatarUpload.value = '';
    renderAvatarElement($('#accountAvatar'), me, '');
  });
}

const clearBannerBtn = $('#clearBannerBtn');
if (clearBannerBtn) {
  clearBannerBtn.addEventListener('click', () => {
    draftBannerUrl = 'preset:cyber-blue';
    if (bannerUpload) bannerUpload.value = '';
    renderBannerElement($('#accountBannerPreview'), draftBannerUrl);
  });
}

const profileForm = $('#profileForm');
if (profileForm) {
  profileForm.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const nickname = ($('#nicknameInput')?.value || '').trim();
      if (draftCategory && !draftGame) {
        toast(`Please select what you are playing under ${draftCategory}.`);
        return;
      }
      const d = await api('/api/account/profile', {
        method: 'POST',
        body: JSON.stringify({
          nickname,
          avatar_url: draftAvatarUrl,
          banner_url: draftBannerUrl,
          applied_category: draftCategory,
          applied_game: draftGame
        })
      });
      me = d.user;
      applyUserToUI();
      toast(d.message || 'Profile updated successfully.');
    } catch (err) {
      toast(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}


function setupStreamPanel() {
  if ($('#streamPageBranch')) $('#streamPageBranch').textContent = me?.branch || 'Branch broadcast';
  refreshStreamPanel();
  if (!window.__stiStreamRefresh) window.__stiStreamRefresh = setInterval(refreshStreamPanel, 8000);
}
async function refreshStreamPanel() {
  if (!me) return;
  try {
    const data = await api('/api/stream/status');
    const live = !!data.live;
    const status = $('#streamStatus'), pageStatus = $('#streamPageStatus');
    [status,pageStatus].filter(Boolean).forEach(el => { el.textContent = live ? 'LIVE' : 'Offline'; el.classList.toggle('online', live); });
    const targets = [
      {frame:$('#liveStreamFrame'),empty:$('#streamEmpty'),indicator:$('#liveIndicator'),title:$('#streamTitle'),branch:$('#streamBranchLabel'),player:$('#streamPlayer')},
      {frame:$('#streamPageFrame'),empty:$('#streamPageEmpty'),indicator:$('#streamPageLiveIndicator'),title:$('#streamPageTitle'),branch:$('#streamPageBranch'),player:$('#streamPagePlayer')}
    ];
    targets.forEach(t => {
      if (!t.frame || !t.empty) return;
      t.indicator.hidden = !live;
      if (live) { t.frame.hidden=false; t.empty.hidden=true; t.frame.src=`/api/stream/frame?branch=${encodeURIComponent(me.branch)}&t=${Date.now()}`; }
      else { t.frame.hidden=true; t.frame.removeAttribute('src'); t.empty.hidden=false; }
      if (t.branch) t.branch.textContent=me.branch || 'Branch broadcast';
    });
    if (data.recordings?.length) {
      const newest=data.recordings[0];
      [$('#streamTitle'),$('#streamPageTitle')].filter(Boolean).forEach(el=>{ if(live) el.textContent=newest.title || 'STI CHAMP Live'; });
    }
    renderStreamArchives(data.recordings || []);
    renderStreamArchives(data.recordings || [], $('#streamPageArchiveList'));
    const browse=$('#streamBrowseEmpty');
    if (browse) browse.textContent = live ? 'A live broadcast is available above. Saved broadcasts are listed in Replays & Highlights.' : 'No other streams available right now.';
  } catch (e) { /* keep the stream pages usable while offline */ }
}
function renderStreamArchives(items, target=$('#streamArchiveList')) {
  if (!target) return;
  if (!items.length) { target.innerHTML = '<p class="archive-empty">No saved broadcasts yet.</p>'; return; }
  target.innerHTML = items.map(item => `<button type="button" class="archive-item" data-recording="${item.id}"><span class="material-symbols-rounded">play_circle</span><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.started || 'Saved broadcast')}</small></span></button>`).join('');
  target.querySelectorAll('[data-recording]').forEach(button => button.addEventListener('click', () => playStreamArchive(button.dataset.recording, button)));
}
function playStreamArchive(id, button) {
  const player = $('#streamPagePlayer');
  if (!player) return;
  const prior = $('#savedStreamVideo'); if (prior) prior.remove();
  const live = $('#streamPageFrame'); live.hidden = true;
  $('#streamPageEmpty').hidden = true; $('#streamPageLiveIndicator').hidden = true;
  const video = document.createElement('video'); video.id = 'savedStreamVideo'; video.controls = true; video.autoplay = true; video.playsInline = true;
  video.src = `/api/stream/recording/${encodeURIComponent(id)}`; player.appendChild(video);
  $$('.archive-item').forEach(x => x.classList.toggle('active', x === button));
  $('#streamPageTitle').textContent = button.querySelector('b')?.textContent || 'Saved broadcast';
  showPage('livestream');
}
async function loadBranchesPage() {
  const select=$('#branchSelect'); if(!select) return;
  try {
    const data=await api('/api/branches');
    select.innerHTML=(data.branches||[]).map(b=>`<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`).join('');
    if(me?.branch && (data.branches||[]).some(b=>b.name===me.branch)) select.value=me.branch;
    await loadSelectedBranch();
  } catch(e) { $('#branchTeams').innerHTML='<div class="empty">Unable to load branches.</div>'; }
}
async function loadSelectedBranch() {
  const branch=$('#branchSelect')?.value; if(!branch) return;
  const category=$('#branchCategory')?.value || 'All', game=$('#branchGame')?.value || 'All';
  $('#selectedBranchName').textContent=branch;
  try {
    const [students,standings]=await Promise.all([
      api(`/api/branches/${encodeURIComponent(branch)}/students`),
      api(`/api/branches/${encodeURIComponent(branch)}/standings?category=${encodeURIComponent(category)}&game=${encodeURIComponent(game)}`)
    ]);
    $('#selectedBranchCount').textContent=`${students.students.length} listed students`;
    const teamMap=new Map();
    students.students.forEach(s=>{ if(s.team) { if(!teamMap.has(s.team)) teamMap.set(s.team,[]); teamMap.get(s.team).push(s.name); }});
    $('#branchTeams').innerHTML=teamMap.size ? [...teamMap.entries()].map(([team,members])=>`<article class="branch-team-card"><b>${escapeHtml(team)}</b><span>${members.length} listed members</span><small>${members.map(escapeHtml).join(', ')}</small></article>`).join('') : '<div class="empty">No teams have been assigned to this branch yet.</div>';
    const rows=standings.standings||[];
    $('#branchStandings').innerHTML=rows.length ? rows.map((r,i)=>`<article class="branch-standing-row"><b class="standing-rank">${i+1}</b><div><strong>${escapeHtml(r.team_name)}</strong><small>${escapeHtml(r.game || r.category || 'Competition')}</small></div><span>${Number(r.wins)||0} W - ${Number(r.losses)||0} L</span><b>${Number(r.points)||0} pts</b></article>`).join('') : '<div class="empty">No verified standings for this category yet.</div>';
    $('#standingDescription').textContent=game==='All' ? `Verified standings · ${category}` : `Verified standings · ${game}`;
  } catch(e) { $('#branchStandings').innerHTML='<div class="empty">Standings are not available right now.</div>'; }
}
$('#branchSelect')?.addEventListener('change',loadSelectedBranch);
$('#branchCategory')?.addEventListener('change', () => {
  const category = $('#branchCategory').value;
  const games = CATEGORY_GAMES[category] || [];
  const gameSelect = $('#branchGame');
  if (gameSelect) {
    gameSelect.innerHTML = '<option value="All">Choose a competition</option>' + games.map(game => `<option value="${escapeHtml(game)}">${escapeHtml(game)}</option>`).join('');
    gameSelect.value = 'All';
  }
  loadSelectedBranch();
});
$('#branchGame')?.addEventListener('change',loadSelectedBranch);

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = e.submitter || e.target.querySelector('button[type="submit"],button');
  btn.disabled = true;
  try {
    const d = await api('/api/login', { method: 'POST', body: JSON.stringify(formData(e.target)) });
    me = d.user;
    showApp();
    toast('Signed in successfully.');
  } catch (err) {
    toast(err.message);
  } finally {
    btn.disabled = false;
  }
});

$('#logout').onclick = async () => {
  try {
    await api('/api/logout', { method: 'POST', body: '{}' });
  } finally {
    me = null;
    location.reload();
  }
};

$('#passwordForm').onsubmit = async e => {
  e.preventDefault();
  try {
    const d = await api('/api/password/change', { method: 'POST', body: JSON.stringify(formData(e.target)) });
    toast(d.message || 'Password updated.');
    e.target.reset();
  } catch (x) {
    toast(x.message);
  }
};

(async () => {
  try {
    const d = await api('/api/me');
    if (d.user) {
      me = d.user;
      showApp();
    } else {
      $('#app').classList.add('hidden');
      $('#auth').classList.remove('hidden');
    }
  } catch (e) {
    $('#app').classList.add('hidden');
    $('#auth').classList.remove('hidden');
  }
})();

setInterval(() => {
  if (me && (!$('#overviewPage').classList.contains('hidden') || !$('#eventsPage').classList.contains('hidden'))) {
    loadDashboard();
  }
}, 30000);
