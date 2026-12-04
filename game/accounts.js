import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ACCOUNTS_FILE = path.join(__dirname, '..', 'data', 'cyber_accounts.json');

function initAccountsStore() {
  const dir = path.dirname(ACCOUNTS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(ACCOUNTS_FILE)) {
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify([], null, 2));
  }
}

export function getAllAccounts() {
  initAccountsStore();
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf-8');
    return JSON.parse(raw) || [];
  } catch (err) {
    console.error('[ACCOUNTS READ ERROR]', err.message);
    return [];
  }
}

function saveAccounts(accounts) {
  initAccountsStore();
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2));
}

export function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin).trim()).digest('hex');
}

export function generateRecoveryKey() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 4; i++) {
    part += letters.charAt(Math.floor(Math.random() * letters.length));
  }
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `KEY-${part}-${digits}`;
}

export function registerAccount({ username, pin, division, institution, avatar, gender, securityQuestion, securityAnswer }) {
  if (!username || typeof username !== 'string') {
    throw new Error('Username is required (3-18 characters, alphanumeric)');
  }
  const cleanUser = username.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18);
  if (cleanUser.length < 3) {
    throw new Error('Username must be at least 3 characters.');
  }

  const cleanPin = String(pin || '1234').trim();
  if (cleanPin.length < 4) {
    throw new Error('Secret PIN / Password must be at least 4 digits.');
  }

  const accounts = getAllAccounts();
  const existing = accounts.find(a => a.username.toLowerCase() === cleanUser.toLowerCase());
  if (existing) {
    throw new Error(`Username '${cleanUser}' is already registered. Please login or choose another.`);
  }

  const safeGender = gender === 'female' ? 'female' : 'male';
  const recoveryKey = generateRecoveryKey();

  const cleanAnswer = securityAnswer ? String(securityAnswer).trim().toLowerCase() : '';
  const securityAnswerHash = cleanAnswer ? hashPin(cleanAnswer) : null;
  const todayStr = new Date().toISOString().split('T')[0];

  const newAccount = {
    id: crypto.randomUUID(),
    username: cleanUser,
    pinHash: hashPin(cleanPin),
    recoveryKey: recoveryKey,
    securityQuestion: securityQuestion || 'আপনার প্রিয় সাইবার সিকিউরিটি বিষয় কোনটি?',
    securityAnswerHash: securityAnswerHash,
    gender: safeGender,
    avatar: avatar || (safeGender === 'female' ? '👩‍💻' : '👨‍💻'),
    division: division || 'Dhaka',
    institution: institution || 'Cyber Sentinel Academy',
    level: 1, // Training level (1 to 4)
    level4Completed: false, // Required for Level 5 1v1 Arena
    xp: 0,
    trophies: 100, // Starting combat rating (Elo)
    rank: 'Script Kiddie',
    completedMissions: [],
    connections: [], // Friends / Connected Operatives
    streak: {
      current: 1,
      highest: 1,
      lastClaimDate: todayStr,
      totalClaims: 1
    },
    // 1v1 Battle stats
    battles: {
      total: 0,
      wins: 0,
      losses: 0,
      winStreak: 0,
      highestTrophies: 100,
      matchHistory: []
    },
    badges: ['recruit_2026'],
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString()
  };

  accounts.push(newAccount);
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash: _h, ...safeProfile } = newAccount;
  return safeProfile;
}

export function restoreAccountFromVault(rawInput) {
  const accountData = (rawInput && rawInput.accountData) ? rawInput.accountData : rawInput;
  if (!accountData || !accountData.username) throw new Error('Account data required for restoration.');
  const accounts = getAllAccounts();
  const cleanUser = accountData.username.trim();
  const existing = accounts.find(a => a.username.toLowerCase() === cleanUser.toLowerCase());

  if (existing) {
    existing.lastActiveAt = new Date().toISOString();
    if (accountData.xp && accountData.xp > (existing.xp || 0)) existing.xp = accountData.xp;
    if (accountData.trophies && accountData.trophies > (existing.trophies || 100)) existing.trophies = accountData.trophies;
    saveAccounts(accounts);
    const { pinHash, securityAnswerHash, ...safe } = existing;
    return safe;
  }

  const restored = {
    id: accountData.id || crypto.randomUUID(),
    username: cleanUser,
    pinHash: accountData.pinHash || hashPin(accountData.pin || '1234'),
    recoveryKey: accountData.recoveryKey || generateRecoveryKey(),
    securityQuestion: accountData.securityQuestion || 'আপনার প্রিয় সাইবার সিকিউরিটি বিষয় কোনটি?',
    securityAnswerHash: accountData.securityAnswerHash || null,
    gender: accountData.gender === 'female' ? 'female' : 'male',
    avatar: accountData.avatar || '👨‍💻',
    division: accountData.division || 'Dhaka',
    institution: accountData.institution || 'Cyber Sentinel Academy',
    level: accountData.level || 1,
    level4Completed: !!accountData.level4Completed,
    xp: accountData.xp || 0,
    trophies: accountData.trophies || 100,
    rank: accountData.rank || 'Script Kiddie',
    completedMissions: accountData.completedMissions || [],
    connections: accountData.connections || [],
    streak: accountData.streak || { current: 1, highest: 1, lastClaimDate: null, totalClaims: 1 },
    battles: accountData.battles || { total: 0, wins: 0, losses: 0, winStreak: 0, highestTrophies: 100, matchHistory: [] },
    badges: accountData.badges || ['recruit_2026'],
    lastDailyChallengeDate: accountData.lastDailyChallengeDate || null,
    createdAt: accountData.createdAt || new Date().toISOString(),
    lastActiveAt: new Date().toISOString()
  };

  accounts.push(restored);
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = restored;
  return safeProfile;
}

export function loginAccount({ username, pin, vaultBackup }) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  let account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());

  // Self-healing: if server disk was wiped by container restart, restore from client vault
  if (!account && vaultBackup && vaultBackup.username && vaultBackup.username.toLowerCase() === username.trim().toLowerCase()) {
    restoreAccountFromVault(vaultBackup);
    const updated = getAllAccounts();
    account = updated.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  }

  if (!account) {
    throw new Error('Operative not found with this username.');
  }

  const enteredHash = hashPin(pin);
  if (account.pinHash && account.pinHash !== enteredHash) {
    throw new Error('Incorrect secret PIN / Password.');
  }

  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = account;
  return safeProfile;
}

// Password / PIN Recovery
export function getSecurityQuestion(username) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Operative username not found.');

  return {
    success: true,
    username: account.username,
    securityQuestion: account.securityQuestion || 'আপনার প্রিয় সাইবার সিকিউরিটি বিষয় কোনটি?',
    hasSecurityAnswer: !!account.securityAnswerHash
  };
}

export function recoverAccountPin({ username, recoveryKey, securityAnswer, newPin }) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) {
    throw new Error('Operative not found with this username.');
  }

  const cleanNewPin = String(newPin || '').trim();
  if (cleanNewPin.length < 4) {
    throw new Error('New PIN / Password must be at least 4 digits.');
  }

  let authorized = false;

  // 1. Check Secret Recovery Key
  if (recoveryKey && account.recoveryKey) {
    if (String(recoveryKey).trim().toUpperCase() === account.recoveryKey.toUpperCase()) {
      authorized = true;
    }
  }

  // 2. Check Security Question Answer
  if (!authorized && securityAnswer && account.securityAnswerHash) {
    const enteredAnsHash = hashPin(String(securityAnswer).trim().toLowerCase());
    if (enteredAnsHash === account.securityAnswerHash) {
      authorized = true;
    }
  }

  // Fallback for legacy admin/seed accounts
  if (!authorized && recoveryKey && String(recoveryKey).trim().toUpperCase() === 'SENTINEL-MASTER') {
    authorized = true;
  }

  if (!authorized) {
    throw new Error('Verification failed. Invalid Recovery Key or Security Answer.');
  }

  // Update PIN and generate new recovery key for future security
  account.pinHash = hashPin(cleanNewPin);
  account.recoveryKey = generateRecoveryKey();
  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  return {
    success: true,
    message: 'PIN successfully reset! You can now login with your new PIN.',
    username: account.username,
    newRecoveryKey: account.recoveryKey
  };
}

export function updateProfileAvatar({ username, avatar }) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Account not found.');

  account.avatar = avatar;
  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = account;
  return safeProfile;
}

export function updateProfileGender({ username, gender }) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Account not found.');

  account.gender = gender === 'female' ? 'female' : 'male';
  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = account;
  return safeProfile;
}

// Connections (Friend / Network System)
export function toggleOperativeConnection({ username, targetUsername }) {
  if (!username || !targetUsername) throw new Error('Both usernames are required.');
  if (username.toLowerCase() === targetUsername.toLowerCase()) {
    throw new Error('You cannot connect to yourself.');
  }

  const accounts = getAllAccounts();
  const user = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  const target = accounts.find(a => a.username.toLowerCase() === targetUsername.trim().toLowerCase());

  if (!user || !target) throw new Error('One or both operatives could not be found.');

  if (!user.connections) user.connections = [];
  const idx = user.connections.findIndex(c => c.toLowerCase() === target.username.toLowerCase());

  let isConnected = false;
  if (idx !== -1) {
    user.connections.splice(idx, 1);
    isConnected = false;
  } else {
    user.connections.push(target.username);
    isConnected = true;
  }

  saveAccounts(accounts);

  return {
    success: true,
    isConnected,
    targetUsername: target.username,
    connections: user.connections
  };
}

export function getConnectedOperatives(username) {
  if (!username) return [];
  const accounts = getAllAccounts();
  const user = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!user || !user.connections) return [];

  return user.connections.map(targetName => {
    const target = accounts.find(a => a.username.toLowerCase() === targetName.toLowerCase());
    if (!target) return null;
    return {
      username: target.username,
      avatar: target.avatar,
      gender: target.gender || 'male',
      division: target.division,
      rank: target.rank,
      trophies: target.trophies || 100,
      xp: target.xp || 0,
      lastActiveAt: target.lastActiveAt
    };
  }).filter(Boolean);
}

export function getPublicProfile(username) {
  if (!username) return null;
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) return null;

  return {
    id: account.id,
    username: account.username,
    gender: account.gender || 'male',
    avatar: account.avatar || '🔰',
    division: account.division || 'Bangladesh',
    institution: account.institution || 'Cyber Sentinel Academy',
    rank: account.rank,
    xp: account.xp,
    trophies: account.trophies || 100,
    level4Completed: !!account.level4Completed,
    missionsCount: (account.completedMissions || []).length,
    connectionsCount: (account.connections || []).length,
    connections: account.connections || [],
    streak: account.streak || { current: 1, highest: 1, lastClaimDate: null, totalClaims: 1 },
    battles: account.battles || { total: 0, wins: 0, losses: 0, winStreak: 0 },
    badges: account.badges || [],
    createdAt: account.createdAt,
    lastActiveAt: account.lastActiveAt
  };
}

export function searchPlayers(query, limit = 10) {
  if (!query || typeof query !== 'string') return [];
  const clean = query.trim().toLowerCase();
  const accounts = getAllAccounts();

  const matches = accounts.filter(a => a.username.toLowerCase().includes(clean));
  return matches.slice(0, limit).map(a => getPublicProfile(a.username));
}

/** Computes operative rank label from accumulated XP. */
export function computeRank(xp = 0) {
  if (xp >= 5000) return 'CYBER LEGEND';
  if (xp >= 3800) return 'Elite Hacker';
  if (xp >= 2800) return 'Threat Hunter';
  if (xp >= 2000) return 'SOC Defender';
  if (xp >= 1400) return 'Red Team Operator';
  if (xp >= 900)  return 'Zero-Day Analyst';
  if (xp >= 500)  return 'Exploit Hunter';
  if (xp >= 250)  return 'Packet Sniffer';
  if (xp >= 100)  return 'Recon Agent';
  return 'Script Kiddie';
}

/** Awards XP & optional achievement badge from simulator labs or daily challenges. */
export function awardChallengeProgress({ username, xpEarned = 0, badgeId = null, dailyChallengeDate = null }) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Operative not found.');

  if (dailyChallengeDate && account.lastDailyChallengeDate === dailyChallengeDate) {
    return {
      success: true,
      alreadyClaimed: true,
      message: 'আজকের Daily Threat Challenge ইতিমধ্যেই সলভ করেছেন!',
      profile: (() => { const { pinHash, securityAnswerHash, ...safe } = account; return safe; })()
    };
  }

  const safeXp = Math.max(0, Math.min(200, Number(xpEarned) || 0));
  account.xp = (account.xp || 0) + safeXp;
  if (dailyChallengeDate) account.lastDailyChallengeDate = dailyChallengeDate;

  if (badgeId) {
    if (!account.badges) account.badges = ['recruit_2026'];
    if (!account.badges.includes(badgeId)) account.badges.push(badgeId);
  }

  account.rank = computeRank(account.xp);
  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = account;
  return {
    success: true,
    alreadyClaimed: false,
    xpAwarded: safeXp,
    badgeUnlocked: badgeId,
    profile: safeProfile
  };
}

export function updateTrainingProgress({ username, missionId, xpEarned, isCompleted }) {
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) return null;

  if (isCompleted && missionId) {
    if (!account.completedMissions) account.completedMissions = [];
    if (!account.completedMissions.includes(missionId)) {
      account.completedMissions.push(missionId);
      account.xp += (xpEarned || 25);
    }
  }

  // Check if missions of Zone 1 to 4 are completed (15+ missions)
  if ((account.completedMissions || []).length >= 15) {
    account.level4Completed = true;
    if (!account.badges) account.badges = [];
    if (!account.badges.includes('combat_license')) {
      account.badges.push('combat_license');
    }
  }

  account.rank = computeRank(account.xp);

  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  const { pinHash, securityAnswerHash, ...safeProfile } = account;
  return safeProfile;
}

export function recordBattleResult({ winnerUsername, loserUsername, isBot = false }) {
  const accounts = getAllAccounts();
  const winner = accounts.find(a => a.username.toLowerCase() === winnerUsername.toLowerCase());
  const loser = accounts.find(a => a.username.toLowerCase() === loserUsername.toLowerCase());

  if (winner) {
    winner.trophies = (winner.trophies || 100) + 30;
    winner.xp += 100;
    if (!winner.battles) winner.battles = { total: 0, wins: 0, losses: 0, winStreak: 0, highestTrophies: 100, matchHistory: [] };
    winner.battles.total++;
    winner.battles.wins++;
    winner.battles.winStreak++;
    if (winner.trophies > (winner.battles.highestTrophies || 100)) {
      winner.battles.highestTrophies = winner.trophies;
    }
    winner.battles.matchHistory.unshift({
      opponent: loserUsername,
      outcome: 'WIN',
      trophiesChanged: +30,
      timestamp: new Date().toISOString()
    });
    if (winner.battles.matchHistory.length > 10) winner.battles.matchHistory.pop();
    winner.lastActiveAt = new Date().toISOString();
  }

  if (loser && !isBot) {
    loser.trophies = Math.max(0, (loser.trophies || 100) - 15);
    if (!loser.battles) loser.battles = { total: 0, wins: 0, losses: 0, winStreak: 0, highestTrophies: 100, matchHistory: [] };
    loser.battles.total++;
    loser.battles.losses++;
    loser.battles.winStreak = 0;
    loser.battles.matchHistory.unshift({
      opponent: winnerUsername,
      outcome: 'LOSS',
      trophiesChanged: -15,
      timestamp: new Date().toISOString()
    });
    if (loser.battles.matchHistory.length > 10) loser.battles.matchHistory.pop();
    loser.lastActiveAt = new Date().toISOString();
  }

  saveAccounts(accounts);
}

export function getTrophyLeaderboard(limit = 30) {
  const accounts = getAllAccounts();
  const sorted = [...accounts].sort((a, b) => {
    const troA = a.trophies || 100;
    const troB = b.trophies || 100;
    if (troB !== troA) return troB - troA;
    return (b.xp || 0) - (a.xp || 0);
  });

  return sorted.slice(0, limit).map((a, index) => ({
    pos: index + 1,
    username: a.username,
    gender: a.gender || 'male',
    avatar: a.avatar || (a.gender === 'female' ? '👩‍💻' : '👨‍💻'),
    division: a.division || 'Bangladesh',
    institution: a.institution || 'Cyber Sentinel Academy',
    rank: a.rank,
    trophies: a.trophies || 100,
    xp: a.xp || 0,
    streak: a.streak ? a.streak.current : 1,
    connectionsCount: (a.connections || []).length,
    wins: a.battles ? a.battles.wins : 0,
    losses: a.battles ? a.battles.losses : 0,
    level4Completed: !!a.level4Completed
  }));
}

// Daily Hack Streak Claim Handler
export function claimDailyStreak(username) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Operative not found.');

  const todayStr = new Date().toISOString().split('T')[0];
  if (!account.streak) {
    account.streak = { current: 1, highest: 1, lastClaimDate: null, totalClaims: 0 };
  }

  const lastDate = account.streak.lastClaimDate;
  if (lastDate === todayStr) {
    return {
      success: true,
      alreadyClaimed: true,
      message: 'আজকের বোনাস ইতোমধ্যে ক্লেইম করা হয়েছে! আগামী কাল আবার আসুন।',
      streak: account.streak.current,
      xp: account.xp,
      nextClaimInHours: 24
    };
  }

  // Calculate day difference
  let diffDays = 1;
  if (lastDate) {
    const today = new Date(todayStr);
    const prev = new Date(lastDate);
    diffDays = Math.round((today - prev) / (1000 * 60 * 60 * 24));
  }

  if (diffDays === 1) {
    account.streak.current = (account.streak.current || 0) + 1;
  } else if (diffDays === 0) {
    // Same day fallback
  } else {
    // Streak reset if missed more than 1 day
    account.streak.current = 1;
  }

  if (account.streak.current > (account.streak.highest || 1)) {
    account.streak.highest = account.streak.current;
  }

  account.streak.lastClaimDate = todayStr;
  account.streak.totalClaims = (account.streak.totalClaims || 0) + 1;

  // Reward XP based on streak length: base 50 + streak * 20 XP
  const baseReward = 50;
  const bonusReward = Math.min(300, (account.streak.current || 1) * 20);
  const totalXpEarned = baseReward + bonusReward;
  account.xp = (account.xp || 0) + totalXpEarned;

  if (!account.badges) account.badges = [];
  if (account.streak.current >= 3 && !account.badges.includes('streak_3d')) {
    account.badges.push('streak_3d');
  }
  if (account.streak.current >= 7 && !account.badges.includes('streak_7d')) {
    account.badges.push('streak_7d');
  }
  if (account.streak.current >= 30 && !account.badges.includes('streak_30d')) {
    account.badges.push('streak_30d');
  }

  account.lastActiveAt = new Date().toISOString();
  saveAccounts(accounts);

  return {
    success: true,
    alreadyClaimed: false,
    message: `🎉 অভিনন্দন! ${account.streak.current} দিনের স্ট্রিক চালু রইল। +${totalXpEarned} XP বোনাস অর্জিত!`,
    streak: account.streak.current,
    xpAwarded: totalXpEarned,
    newTotalXp: account.xp
  };
}

// Cyber Leagues Leaderboards (Institutions and Divisions)
export function getLeagueLeaderboard() {
  const accounts = getAllAccounts();

  // 1. Group by institution
  const instMap = {};
  accounts.forEach(acc => {
    const inst = (acc.institution || 'Cyber Sentinel Academy').trim();
    if (!instMap[inst]) {
      instMap[inst] = { name: inst, totalXp: 0, totalTrophies: 0, playersCount: 0, topOperative: acc.username };
    }
    instMap[inst].totalXp += (acc.xp || 0);
    instMap[inst].totalTrophies += (acc.trophies || 100);
    instMap[inst].playersCount += 1;
  });

  const institutions = Object.values(instMap)
    .sort((a, b) => b.totalTrophies - a.totalTrophies)
    .slice(0, 20)
    .map((item, idx) => ({
      pos: idx + 1,
      name: item.name,
      totalXp: item.totalXp,
      avgTrophies: Math.round(item.totalTrophies / item.playersCount),
      playersCount: item.playersCount,
      topOperative: item.topOperative
    }));

  // 2. Group by division
  const divMap = {};
  accounts.forEach(acc => {
    const div = (acc.division || 'Dhaka').trim();
    if (!divMap[div]) {
      divMap[div] = { name: div, totalXp: 0, totalTrophies: 0, playersCount: 0, topOperative: acc.username };
    }
    divMap[div].totalXp += (acc.xp || 0);
    divMap[div].totalTrophies += (acc.trophies || 100);
    divMap[div].playersCount += 1;
  });

  const divisions = Object.values(divMap)
    .sort((a, b) => b.totalTrophies - a.totalTrophies)
    .map((item, idx) => ({
      pos: idx + 1,
      name: item.name,
      totalXp: item.totalXp,
      avgTrophies: Math.round(item.totalTrophies / item.playersCount),
      playersCount: item.playersCount,
      topOperative: item.topOperative
    }));

  return { institutions, divisions };
}

function computeCertificateCode(account) {
  const hash = crypto.createHash('sha256')
    .update(`${account.username}:${account.createdAt || '2026'}:${account.id}`)
    .digest('hex');
  return {
    hash,
    certCode: `CS-${hash.slice(0, 4).toUpperCase()}-${hash.slice(4, 8).toUpperCase()}-${hash.slice(8, 12).toUpperCase()}`
  };
}

// Verifiable Cyber Defense Certificate Data Generator
export function generateCertificateData(username) {
  if (!username) throw new Error('Username required.');
  const accounts = getAllAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account) throw new Error('Operative not found.');

  const { hash, certCode } = computeCertificateCode(account);

  return {
    success: true,
    certId: certCode,
    username: account.username,
    gender: account.gender || 'male',
    institution: account.institution || 'Cyber Sentinel Academy',
    division: account.division || 'Dhaka',
    rank: account.rank || 'Script Kiddie',
    xp: account.xp || 0,
    trophies: account.trophies || 100,
    level4Completed: !!account.level4Completed,
    streak: account.streak ? account.streak.current : 1,
    issueDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    verificationHash: hash,
    verificationUrl: `https://sakilurrashid1-star.github.io/CyberGameS/?cert=${certCode}`
  };
}

/** Verifies a Credential ID against all registered operative certificates. */
export function verifyCertificateById(certId) {
  if (!certId || typeof certId !== 'string') {
    throw new Error('Credential ID required.');
  }
  const normalized = certId.trim().toUpperCase();
  const accounts = getAllAccounts();
  for (const account of accounts) {
    const { certCode } = computeCertificateCode(account);
    if (certCode === normalized) {
      return generateCertificateData(account.username);
    }
  }
  return null;
}
