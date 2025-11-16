
import type { User, MainTask, PartnershipTask, AdminSettings, PromoCode, ReferredUser, WithdrawalRequest, Activity, AdminDashboardStats } from '../types';

// =================================================================================
// !! API সার্ভিস কনফিগারেশন !!
// আপনার আসল ব্যাকএন্ড প্রস্তুত হয়ে গেলে, নিচের দুটি ভেরিয়েবলের মান পরিবর্তন করুন।
// =================================================================================

// আপনার ব্যাকএন্ড সার্ভারের মূল URL এখানে দিন।
// যেমন: https://your-api.com/v1
const API_BASE_URL = 'YOUR_BACKEND_API_URL_HERE'; 

// আপনার ব্যাকএন্ডকে সুরক্ষিত রাখার জন্য একটি API কী এখানে দিন।
const API_KEY = 'YOUR_API_KEY_HERE';

// এই ভেরিয়েবলটি স্বয়ংক্রিয়ভাবে নির্ধারণ করবে যে মক API ব্যবহার করতে হবে নাকি আসল API।
const USE_MOCK_API = API_BASE_URL.includes('YOUR_BACKEND_API_URL_HERE');


// =================================================================================
// !! মক API সার্ভিস (localStorage ভিত্তিক) !!
// USE_MOCK_API সত্য হলে, নিচের কোডগুলো কার্যকর হবে।
// =================================================================================

const MOCK_DB_DEFAULTS = {
    user: {
        name: 'Tamim Iqbal',
        id: '@tamim123',
        avatar: 'T',
        avatarUrl: `https://i.pravatar.cc/150?u=tamim123`,
        coins: 1250.75,
        todayAds: 5,
        totalAds: 152,
        totalReferrals: 12,
        totalEarnings: 2500,
        referralLink: '',
    },
    adminSettings: {
        dailyAdLimit: 100,
        adMinPoints: 5,
        adMaxPoints: 20,
        adScriptId: '0c3e742e-ca23-4573-90d2-96973c79080b',
        premiumReferralBonus: 500,
        normalReferralBonus: 100,
        referralMessage: "Invite your friends to Earn Pro! You'll get **{premiumBonus}** coins for each Premium user and **{normalBonus}** for each normal user.",
        botUsername: 'EarnProBot',
        minimumWithdrawal: 1000,
    },
    mainTasks: [
        { id: 'mt1', title: 'Join Telegram Channel', points: 50, link: 'https://t.me/telegram', category: 'telegram' as const, limit: 1000, completions: 120, channelId: '@telegram' },
        { id: 'mt2', title: 'Visit Our Website', points: 25, link: 'https://google.com', category: 'website' as const, limit: 5000, completions: 4500 },
    ],
    partnershipTasks: [
         { id: 'pt1', title: 'Subscribe to YouTube', points: 75, link: 'https://youtube.com', type: 'youtube' as const, category: 'Entertainment', limit: 500, completions: 150 },
        { id: 'pt2', title: 'Join Partner Channel', points: 60, link: 'https://t.me/durov', type: 'telegram' as const, category: 'News', limit: 200, completions: 199, channelId: '@durov' },
    ],
    promoCodes: [
        { id: 'pc1', code: 'WELCOME100', reward: 100, usesLeft: 50 },
        { id: 'pc2', code: 'LAUNCH50', reward: 50, usesLeft: 0 },
    ],
    referredUsers: [
        { name: 'John Doe', id: '@johndoe', avatar: 'J', pointsEarned: 100, isPremium: true },
        { name: 'Jane Smith', id: '@janesmith', avatar: 'J', pointsEarned: 50, isPremium: false },
    ],
    withdrawalRequests: [
         { id: 'wr1', userId: '@tamim123', userName: 'Tamim Iqbal', walletAddress: 'UQ...', amount: 1500, status: 'completed' as const, date: new Date(Date.now() - 86400000 * 2).toISOString() },
        { id: 'wr2', userId: '@tamim123', userName: 'Tamim Iqbal', walletAddress: 'UQ...', amount: 1200, status: 'pending' as const, date: new Date(Date.now() - 86400000).toISOString() },
        { id: 'wr3', userId: '@someoneelse', userName: 'John Doe', walletAddress: 'UQ...', amount: 2000, status: 'pending' as const, date: new Date().toISOString() },
    ],
    completedTasks: ['mt2'],
    dashboard: {
        stats: {
            totalUsers: 12543,
            totalCoinsEarned: 8765432,
            activeUsersToday: 1234,
            tasksCompletedToday: 5678,
            dailyEarnings: [1200, 1500, 1300, 1800, 2200, 1900, 2500],
        },
        activity: [
            { id: 'act1', text: 'John Doe completed "Join Telegram" task.', time: '2 mins ago', icon: 'fa-check-circle', color: 'text-green-500' },
            { id: 'act2', text: 'New user "Sarah" just signed up.', time: '5 mins ago', icon: 'fa-user-plus', color: 'text-blue-500' },
            { id: 'act3', text: 'Withdrawal request for 1,500 coins approved.', time: '10 mins ago', icon: 'fa-paper-plane', color: 'text-purple-500' },
        ]
    }
};

const getData = <T>(key: keyof typeof MOCK_DB_DEFAULTS, initialData: T): T => {
    try {
        const item = localStorage.getItem(`mock_db_${key}`);
        return item ? JSON.parse(item) : initialData;
    } catch (error) {
        console.warn(`Error reading ${key} from localStorage`, error);
        return initialData;
    }
};

const saveData = <T>(key: keyof typeof MOCK_DB_DEFAULTS, data: T): void => {
    try {
        localStorage.setItem(`mock_db_${key}`, JSON.stringify(data));
    } catch (error) {
        console.error(`Error saving ${key} to localStorage`, error);
    }
};

const apiDelay = (ms = 200) => new Promise(resolve => setTimeout(resolve, ms));

// =================================================================================
// !! আসল API কল ফাংশন !!
// USE_MOCK_API মিথ্যা হলে, এই ফাংশনগুলো ব্যবহৃত হবে।
// =================================================================================

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        ...options.headers,
    };

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
        if (!response.ok) {
            console.error(`API request to ${endpoint} failed:`, response.statusText);
            throw new Error(`An unknown API error occurred`);
        }
        return response.json() as Promise<T>;
    } catch (error) {
        console.error(`API request to ${endpoint} failed:`, error);
        throw new Error(`An unknown API error occurred`);
    }
}


// --- API Functions ---

// User
export const fetchUser = async (tgUser: any): Promise<User> => {
    if (USE_MOCK_API) {
        await apiDelay();
        let user = getData('user', MOCK_DB_DEFAULTS.user);
        if (tgUser) {
            user = {
                ...user,
                id: tgUser.username ? `@${tgUser.username}` : `id_${tgUser.id}`,
                name: `${tgUser.first_name} ${tgUser.last_name || ''}`.trim(),
                avatar: tgUser.first_name.charAt(0),
                avatarUrl: tgUser.photo_url || `https://i.pravatar.cc/150?u=${tgUser.id}`,
            };
            saveData('user', user);
        }
        return Promise.resolve(user);
    }
    const userId = tgUser?.id || 'anonymous';
    return apiFetch(`/users/${userId}`, { method: 'POST', body: JSON.stringify(tgUser) });
};

export const updateUser = async (user: User): Promise<User> => {
    if (USE_MOCK_API) {
        await apiDelay();
        saveData('user', user);
        return Promise.resolve(user);
    }
    return apiFetch(`/users`, { method: 'PUT', body: JSON.stringify(user) });
};

// Tasks
export const fetchMainTasks = async (): Promise<MainTask[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('mainTasks', MOCK_DB_DEFAULTS.mainTasks));
    }
    return apiFetch('/tasks/main');
};

export const addMainTask = async (task: Omit<MainTask, 'id' | 'completions'>): Promise<MainTask> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('mainTasks', MOCK_DB_DEFAULTS.mainTasks);
        const newTask = { ...task, id: `mt_${Date.now()}`, completions: 0 };
        saveData('mainTasks', [...tasks, newTask]);
        return Promise.resolve(newTask);
    }
    return apiFetch('/tasks/main', { method: 'POST', body: JSON.stringify(task) });
};

export const deleteMainTask = async (id: string): Promise<{ id: string }> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('mainTasks', MOCK_DB_DEFAULTS.mainTasks);
        saveData('mainTasks', tasks.filter(t => t.id !== id));
        return Promise.resolve({ id });
    }
    await apiFetch(`/tasks/main/${id}`, { method: 'DELETE' });
    return { id };
};

export const updateMainTask = async (task: MainTask): Promise<MainTask> => {
     if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('mainTasks', MOCK_DB_DEFAULTS.mainTasks);
        saveData('mainTasks', tasks.map(t => t.id === task.id ? task : t));
        return Promise.resolve(task);
    }
    return apiFetch(`/tasks/main/${task.id}`, { method: 'PUT', body: JSON.stringify(task) });
};

export const fetchPartnershipTasks = async (): Promise<PartnershipTask[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('partnershipTasks', MOCK_DB_DEFAULTS.partnershipTasks));
    }
    return apiFetch('/tasks/partnership');
};

export const addPartnershipTask = async (task: Omit<PartnershipTask, 'id' | 'completions'>): Promise<PartnershipTask> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('partnershipTasks', MOCK_DB_DEFAULTS.partnershipTasks);
        const newTask = { ...task, id: `pt_${Date.now()}`, completions: 0 };
        saveData('partnershipTasks', [...tasks, newTask]);
        return Promise.resolve(newTask);
    }
    return apiFetch('/tasks/partnership', { method: 'POST', body: JSON.stringify(task) });
};

export const deletePartnershipTask = async (id: string): Promise<{ id: string }> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('partnershipTasks', MOCK_DB_DEFAULTS.partnershipTasks);
        saveData('partnershipTasks', tasks.filter(t => t.id !== id));
        return Promise.resolve({ id });
    }
    await apiFetch(`/tasks/partnership/${id}`, { method: 'DELETE' });
    return { id };
};

export const updatePartnershipTask = async (task: PartnershipTask): Promise<PartnershipTask> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('partnershipTasks', MOCK_DB_DEFAULTS.partnershipTasks);
        saveData('partnershipTasks', tasks.map(t => t.id === task.id ? task : t));
        return Promise.resolve(task);
    }
    return apiFetch(`/tasks/partnership/${task.id}`, { method: 'PUT', body: JSON.stringify(task) });
};

// Admin Settings
export const fetchAdminSettings = async (): Promise<AdminSettings> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('adminSettings', MOCK_DB_DEFAULTS.adminSettings));
    }
    return apiFetch('/settings');
};

export const updateAdminSettings = async (settings: AdminSettings): Promise<AdminSettings> => {
    if (USE_MOCK_API) {
        await apiDelay();
        saveData('adminSettings', settings);
        return Promise.resolve(settings);
    }
    return apiFetch('/settings', { method: 'PUT', body: JSON.stringify(settings) });
};

// Completed Tasks
export const fetchCompletedTasks = async (): Promise<string[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('completedTasks', MOCK_DB_DEFAULTS.completedTasks));
    }
    return apiFetch('/tasks/completed');
};

export const addCompletedTask = async (taskId: string): Promise<{ taskId: string }> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const tasks = getData('completedTasks', MOCK_DB_DEFAULTS.completedTasks);
        if (!tasks.includes(taskId)) {
            saveData('completedTasks', [...tasks, taskId]);
        }
        return Promise.resolve({ taskId });
    }
    await apiFetch('/tasks/completed', { method: 'POST', body: JSON.stringify({ taskId }) });
    return { taskId };
};

// Promo Codes
export const fetchPromoCodes = async (): Promise<PromoCode[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('promoCodes', MOCK_DB_DEFAULTS.promoCodes));
    }
    return apiFetch('/promocodes');
};

export const addPromoCode = async (promo: Omit<PromoCode, 'id'>): Promise<PromoCode> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const promos = getData('promoCodes', MOCK_DB_DEFAULTS.promoCodes);
        const newPromo = { ...promo, id: `pc_${Date.now()}` };
        saveData('promoCodes', [...promos, newPromo]);
        return Promise.resolve(newPromo);
    }
    return apiFetch('/promocodes', { method: 'POST', body: JSON.stringify(promo) });
};

export const deletePromoCode = async (id: string): Promise<{ id: string }> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const promos = getData('promoCodes', MOCK_DB_DEFAULTS.promoCodes);
        saveData('promoCodes', promos.filter(p => p.id !== id));
        return Promise.resolve({ id });
    }
    await apiFetch(`/promocodes/${id}`, { method: 'DELETE' });
    return { id };
};

export const updatePromoCode = async (promo: PromoCode): Promise<PromoCode> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const promos = getData('promoCodes', MOCK_DB_DEFAULTS.promoCodes);
        saveData('promoCodes', promos.map(p => p.id === promo.id ? promo : p));
        return Promise.resolve(promo);
    }
    return apiFetch(`/promocodes/${promo.id}`, { method: 'PUT', body: JSON.stringify(promo) });
};

// Referred Users
export const fetchReferredUsers = async (): Promise<ReferredUser[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('referredUsers', MOCK_DB_DEFAULTS.referredUsers));
    }
    return apiFetch('/users/referrals');
};

// Withdrawals
export const fetchWithdrawalRequests = async (): Promise<WithdrawalRequest[]> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('withdrawalRequests', MOCK_DB_DEFAULTS.withdrawalRequests));
    }
    return apiFetch('/withdrawals');
};

export const addWithdrawalRequest = async (request: Omit<WithdrawalRequest, 'id' | 'date' | 'status'>): Promise<WithdrawalRequest> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const requests = getData('withdrawalRequests', MOCK_DB_DEFAULTS.withdrawalRequests);
        const newRequest = {
            ...request,
            id: `wr_${Date.now()}`,
            date: new Date().toISOString(),
            status: 'pending' as const
        };
        saveData('withdrawalRequests', [...requests, newRequest]);
        return Promise.resolve(newRequest);
    }
    return apiFetch('/withdrawals', { method: 'POST', body: JSON.stringify(request) });
};

export const updateWithdrawalRequest = async (request: WithdrawalRequest): Promise<WithdrawalRequest> => {
    if (USE_MOCK_API) {
        await apiDelay();
        const requests = getData('withdrawalRequests', MOCK_DB_DEFAULTS.withdrawalRequests);
        saveData('withdrawalRequests', requests.map(r => r.id === request.id ? request : r));
        return Promise.resolve(request);
    }
    return apiFetch(`/withdrawals/${request.id}`, { method: 'PUT', body: JSON.stringify(request) });
};

// Dashboard
export const fetchDashboardStats = async (): Promise<{ stats: AdminDashboardStats; activity: Activity[] }> => {
    if (USE_MOCK_API) {
        await apiDelay();
        return Promise.resolve(getData('dashboard', MOCK_DB_DEFAULTS.dashboard));
    }
    return apiFetch('/dashboard/stats');
};
