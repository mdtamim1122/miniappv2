
import React, { useState, useEffect, useCallback } from 'react';
import type { Tab, User, MainTask, PartnershipTask, AdminSettings, NotificationType, AdminDashboardStats, Activity, PromoCode, ReferredUser, WithdrawalRequest } from './types';
import BottomNav from './components/BottomNav';
import HomeTab from './tabs/HomeTab';
import TasksTab from './tabs/TasksTab';
import ReferralTab from './tabs/ReferralTab';
import WithdrawTab from './tabs/WithdrawTab';
import LeaderboardTab from './tabs/LeaderboardTab';
import Notification from './components/Notification';
import AdminTab from './tabs/AdminTab';
import * as api from './services/api';

declare global {
    interface Window {
        showGiga: () => Promise<void>;
        Telegram: {
            WebApp: {
                ready: () => void;
                expand: () => void;
                initDataUnsafe: {
                    user?: {
                        id: number;
                        first_name: string;
                        last_name?: string;
                        username?: string;
                        photo_url?: string;
                        is_premium?: boolean;
                    };
                };
            };
        };
    }
}

const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState(true);
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
    const [activeTab, setActiveTab] = useState<Tab>('home');
    
    // State initialized as null/empty, will be populated by API
    const [user, setUser] = useState<User | null>(null);
    const [notification, setNotification] = useState({ show: false, message: '', type: 'success' as NotificationType });
    const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);
    const [mainTasks, setMainTasks] = useState<MainTask[]>([]);
    const [partnershipTasks, setPartnershipTasks] = useState<PartnershipTask[]>([]);
    const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
    const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
    const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);
    const [completedTasks, setCompletedTasks] = useState<string[]>([]);
    const [pendingCheckTasks, setPendingCheckTasks] = useState<string[]>([]);
    const [mockJoinedChannels, setMockJoinedChannels] = useState<Set<string>>(new Set());
    const [dashboardStats, setDashboardStats] = useState<AdminDashboardStats | null>(null);
    const [recentActivity, setRecentActivity] = useState<Activity[]>([]);

    const showNotification = useCallback((message: string, type: NotificationType = 'success') => {
        setNotification({ show: true, message, type });
        setTimeout(() => {
            setNotification({ show: false, message: '', type: 'success' });
        }, 3000);
    }, []);

    useEffect(() => {
        const initTelegram = () => {
             if (window.Telegram && window.Telegram.WebApp) {
                const tg = window.Telegram.WebApp;
                tg.ready();
                tg.expand();
            }
        };

        const loadData = async () => {
            setIsLoading(true);
            try {
                initTelegram();
                const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;

                const [
                    settingsData,
                    userData,
                    mainTasksData,
                    partnershipTasksData,
                    promoCodesData,
                    referredUsersData,
                    withdrawalRequestsData,
                    completedTasksData,
                    dashboardData
                ] = await Promise.all([
                    api.fetchAdminSettings(),
                    api.fetchUser(tgUser),
                    api.fetchMainTasks(),
                    api.fetchPartnershipTasks(),
                    api.fetchPromoCodes(),
                    api.fetchReferredUsers(),
                    api.fetchWithdrawalRequests(),
                    api.fetchCompletedTasks(),
                    api.fetchDashboardStats()
                ]);
                
                setAdminSettings(settingsData);
                const finalUserData = { ...userData, referralLink: `https://t.me/${settingsData.botUsername}?start=ref_${tgUser?.id || 'tamim123'}`};
                setUser(finalUserData);
                setMainTasks(mainTasksData);
                setPartnershipTasks(partnershipTasksData);
                setPromoCodes(promoCodesData);
                setReferredUsers(referredUsersData);
                setWithdrawalRequests(withdrawalRequestsData);
                setCompletedTasks(completedTasksData);
                setDashboardStats(dashboardData.stats);
                setRecentActivity(dashboardData.activity);

            } catch (err) {
                console.error("Failed to load initial data", err);
                showNotification("Error loading data. Please try again.", "error");
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, [showNotification]);


    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);
    
    useEffect(() => {
        if (adminSettings?.adScriptId) {
            const scriptId = `giga-ad-script-${adminSettings.adScriptId}`;
            const existingScript = document.getElementById(scriptId);
            if (existingScript) {
                existingScript.remove();
            }

            const script = document.createElement('script');
            script.id = scriptId;
            script.src = `https://ad.gigapub.tech/script?id=${adminSettings.adScriptId}`;
            script.async = true;
            document.head.appendChild(script);

            return () => {
                const scriptElement = document.getElementById(scriptId);
                if (scriptElement) {
                    document.head.removeChild(scriptElement);
                }
            };
        }
    }, [adminSettings?.adScriptId]);

    const handleThemeToggle = useCallback(() => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    }, []);

    const addCoins = useCallback(async (points: number) => {
        if (!user) return;
        const updatedUser = {
            ...user,
            coins: user.coins + points,
            totalEarnings: user.totalEarnings + points,
        };
        await api.updateUser(updatedUser);
        setUser(updatedUser);
    }, [user]);

    const handleWatchAd = useCallback(async () => {
        if (!user || !adminSettings) return;

        if (user.todayAds >= adminSettings.dailyAdLimit) {
            showNotification("Daily ad limit reached.", 'error');
            return;
        }

        if (typeof window.showGiga !== 'function') {
            showNotification('Ad service is not available. Check settings.', 'error');
            return;
        }

        try {
            await window.showGiga();
            const points = Math.floor(Math.random() * (adminSettings.adMaxPoints - adminSettings.adMinPoints + 1)) + adminSettings.adMinPoints;
            const updatedUser = {
                ...user,
                todayAds: user.todayAds + 1,
                totalAds: user.totalAds + 1,
            };
            await api.updateUser(updatedUser);
            setUser(updatedUser);
            addCoins(points);
            showNotification(`Ad watched! You earned ${points} coins.`);
        } catch (e) {
            console.error("Ad error:", e);
            showNotification('Failed to show ad. Please try again.', 'error');
        }
    }, [addCoins, showNotification, user, adminSettings]);

    const handleGoToTask = useCallback((taskId: string, link: string) => {
        const task = mainTasks.find(t => t.id === taskId) || partnershipTasks.find(t => t.id === taskId);

        if (task && (('type' in task && task.type === 'telegram') || (!('type' in task) && task.category === 'telegram')) && task.channelId) {
            setMockJoinedChannels(prev => new Set(prev).add(task.channelId!));
        }

        if (!pendingCheckTasks.includes(taskId) && !completedTasks.includes(taskId)) {
            setPendingCheckTasks(prev => [...prev, taskId]);
        }
        window.open(link, '_blank');
    }, [completedTasks, pendingCheckTasks, mainTasks, partnershipTasks]);

    const verifyTelegramMembership = async (userId: string | number | undefined, channelId: string): Promise<boolean> => {
        return new Promise(resolve => {
            setTimeout(() => {
                resolve(mockJoinedChannels.has(channelId));
            }, 1500);
        });
    };
    
    // Fix: Refactored to correctly handle type inference for main and partnership tasks to avoid type errors.
    const handleCheckTask = useCallback(async (taskId: string, points: number) => {
        const mainTask = mainTasks.find(t => t.id === taskId);
        const partnershipTask = partnershipTasks.find(t => t.id === taskId);
        const task = mainTask || partnershipTask;
        if (!task) return;

        if (task.completions >= task.limit) {
            showNotification("This task is no longer available.", 'error');
            return;
        }
        
        if (!task.channelId) {
            showNotification("Task configuration error: Channel ID missing.", 'error');
            return;
        }

        showNotification("Verifying task completion...", 'success');

        const userId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
        if (!userId) {
            showNotification("Could not identify user for verification.", 'error');
            return;
        }
        
        const isMember = await verifyTelegramMembership(userId, task.channelId);

        if (isMember) { 
            setPendingCheckTasks(prev => prev.filter(id => id !== taskId));
            await api.addCompletedTask(taskId);
            setCompletedTasks(prev => [...prev, taskId]);
            addCoins(points);
            
            if (mainTask) {
                const updatedTask = { ...mainTask, completions: mainTask.completions + 1 };
                await api.updateMainTask(updatedTask);
                setMainTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t));
            } else if (partnershipTask) {
                const updatedTask = { ...partnershipTask, completions: partnershipTask.completions + 1 };
                await api.updatePartnershipTask(updatedTask);
                setPartnershipTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t));
            }
            showNotification("Verification Successful! Coins awarded.", 'success');
        } else { 
            setPendingCheckTasks(prev => prev.filter(id => id !== taskId));
            showNotification("Verification Failed! Please join the channel and try again.", 'error');
        }
    }, [addCoins, showNotification, mainTasks, partnershipTasks, mockJoinedChannels]);

    // Fix: Refactored to correctly handle type inference for main and partnership tasks to avoid type errors.
    const handleSimpleTask = useCallback(async (taskId: string, points: number, link?: string) => {
        if (completedTasks.includes(taskId)) return;
        
        const mainTask = mainTasks.find(t => t.id === taskId);
        const partnershipTask = partnershipTasks.find(t => t.id === taskId);
        const task = mainTask || partnershipTask;

        if (!task || task.completions >= task.limit) {
            showNotification("This task is no longer available.", 'error');
            return;
        }

        addCoins(points);
        await api.addCompletedTask(taskId);
        setCompletedTasks(prev => [...prev, taskId]);

        if(mainTask) {
            const updatedTask = { ...mainTask, completions: mainTask.completions + 1 };
            await api.updateMainTask(updatedTask);
            setMainTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t));
        } else if(partnershipTask) {
            const updatedTask = { ...partnershipTask, completions: partnershipTask.completions + 1 };
            await api.updatePartnershipTask(updatedTask);
            setPartnershipTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t));
        }
        showNotification(`You earned ${points} coins!`);
        if (link) {
            window.open(link, '_blank');
        }
    }, [addCoins, showNotification, completedTasks, mainTasks, partnershipTasks]);
    
    const handlePromoClaim = useCallback(async (code: string) => {
        const promo = promoCodes.find(p => p.code.toLowerCase() === code.toLowerCase());

        if (!promo || promo.usesLeft <= 0) {
            showNotification(promo ? 'This promo code has expired.' : 'Invalid promo code.', 'error');
            return;
        }
        
        const updatedPromo = { ...promo, usesLeft: promo.usesLeft - 1 };
        await api.updatePromoCode(updatedPromo);
        setPromoCodes(prev => prev.map(p => p.id === promo.id ? updatedPromo : p));
        addCoins(promo.reward);
        showNotification(`Success! You earned ${promo.reward} coins.`, 'success');
    }, [promoCodes, addCoins, showNotification]);
    
    const handleWithdrawRequest = useCallback(async (walletAddress: string, amount: number) => {
        if (!user || !adminSettings) return;

        if (amount < adminSettings.minimumWithdrawal || amount <= 0 || user.coins < amount) {
            showNotification(amount < adminSettings.minimumWithdrawal ? `Minimum is ${adminSettings.minimumWithdrawal} coins.` : "Invalid amount or insufficient balance.", 'error');
            return;
        }
        
        const updatedUser = { ...user, coins: user.coins - amount };
        await api.updateUser(updatedUser);
        setUser(updatedUser);

        const newRequest = await api.addWithdrawalRequest({ userId: user.id, userName: user.name, walletAddress, amount });
        setWithdrawalRequests(prev => [...prev, newRequest]);
        showNotification("Withdrawal request submitted successfully.", 'success');
    }, [user, adminSettings, showNotification]);

    const handleApproveWithdrawal = useCallback(async (requestId: string) => {
        showNotification(`Processing withdrawal...`, 'success');
        const request = withdrawalRequests.find(req => req.id === requestId);
        if (!request) return;

        const updatedRequest = { ...request, status: 'completed' as const };
        await api.updateWithdrawalRequest(updatedRequest);
        setWithdrawalRequests(prev => prev.map(req => req.id === requestId ? updatedRequest : req));
        showNotification('Withdrawal Approved and Processed!', 'success');
    }, [withdrawalRequests, showNotification]);

    const handleRejectWithdrawal = useCallback(async (requestId: string) => {
        const request = withdrawalRequests.find(req => req.id === requestId);
        if (!request) return;

        // This refund logic is a simulation. In a real app, you'd fetch the specific user to refund.
        if(user && request.userId === user.id) {
            const updatedUser = { ...user, coins: user.coins + request.amount };
            await api.updateUser(updatedUser);
            setUser(updatedUser);
        }

        const updatedRequest = { ...request, status: 'rejected' as const };
        await api.updateWithdrawalRequest(updatedRequest);
        setWithdrawalRequests(prev => prev.map(req => req.id === requestId ? updatedRequest : req));
        showNotification('Withdrawal request rejected. Coins refunded.', 'error');
    }, [withdrawalRequests, user, showNotification]);

    const addMainTask = async (task: Omit<MainTask, 'id' | 'completions'>) => {
        const newTask = await api.addMainTask(task);
        setMainTasks(prev => [...prev, newTask]);
        showNotification('Main Task Added!');
    };
    const deleteMainTask = async (id: string) => {
        await api.deleteMainTask(id);
        setMainTasks(prev => prev.filter(task => task.id !== id));
        showNotification('Main Task Deleted!');
    };
    const addPartnershipTask = async (task: Omit<PartnershipTask, 'id' | 'completions'>) => {
        const newTask = await api.addPartnershipTask(task);
        setPartnershipTasks(prev => [...prev, newTask]);
        showNotification('Partnership Task Added!');
    };
    const deletePartnershipTask = async (id: string) => {
        await api.deletePartnershipTask(id);
        setPartnershipTasks(prev => prev.filter(task => task.id !== id));
        showNotification('Partnership Task Deleted!');
    };
    const handleSettingsChange = async (settings: AdminSettings) => {
        const updatedSettings = await api.updateAdminSettings(settings);
        setAdminSettings(updatedSettings);
        if (user) {
            setUser({ ...user, referralLink: `https://t.me/${updatedSettings.botUsername}?start=ref_${window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 'tamim123'}` });
        }
        showNotification('Settings saved!');
    };
    const addPromoCode = async (promo: Omit<PromoCode, 'id'>) => {
        const newPromo = await api.addPromoCode(promo);
        setPromoCodes(prev => [...prev, newPromo]);
        showNotification('Promo Code Created!');
    };
    const deletePromoCode = async (id: string) => {
        await api.deletePromoCode(id);
        setPromoCodes(prev => prev.filter(p => p.id !== id));
        showNotification('Promo Code Deleted!');
    };

    if (isLoading || !user || !adminSettings || !dashboardStats) {
        return (
            <div className="w-full h-[100dvh] flex items-center justify-center bg-[#F2F2F7] dark:bg-[#1C1C1E]">
                <div className="flex flex-col items-center gap-4">
                    <i className="fas fa-spinner fa-spin text-4xl text-blue-500"></i>
                    <p className="text-gray-600 dark:text-gray-300 font-medium">Loading App...</p>
                </div>
            </div>
        );
    }

    const renderTabContent = () => {
        const taskHandlers = {
            onGoToTask: handleGoToTask,
            onCheckTask: handleCheckTask,
            onSimpleTask: handleSimpleTask,
        };

        switch (activeTab) {
            case 'home':
                return <HomeTab user={user} mainTasks={mainTasks} onPromoClaim={handlePromoClaim} theme={theme} onThemeToggle={handleThemeToggle} completedTasks={completedTasks} pendingCheckTasks={pendingCheckTasks} onNavigate={setActiveTab} {...taskHandlers} />;
            case 'tasks':
                return <TasksTab user={user} partnershipTasks={partnershipTasks} onWatchAd={handleWatchAd} settings={adminSettings} completedTasks={completedTasks} pendingCheckTasks={pendingCheckTasks} {...taskHandlers} />;
            case 'referral':
                return <ReferralTab user={user} showNotification={showNotification} referredUsers={referredUsers} settings={adminSettings} />;
            case 'withdraw':
                return <WithdrawTab user={user} requests={withdrawalRequests.filter(r => r.userId === user.id)} onWithdrawRequest={handleWithdrawRequest} settings={adminSettings} />;
            case 'leaderboard':
                return <LeaderboardTab user={user} onBack={() => setActiveTab('home')} />;
            case 'admin':
                return <AdminTab mainTasks={mainTasks} partnershipTasks={partnershipTasks} promoCodes={promoCodes} withdrawalRequests={withdrawalRequests} onAddMainTask={addMainTask} onDeleteMainTask={deleteMainTask} onAddPartnershipTask={addPartnershipTask} onDeletePartnershipTask={deletePartnershipTask} onAddPromoCode={addPromoCode} onDeletePromoCode={deletePromoCode} onApproveWithdrawal={handleApproveWithdrawal} onRejectWithdrawal={handleRejectWithdrawal} settings={adminSettings} onSettingsChange={handleSettingsChange} dashboardStats={dashboardStats} recentActivity={recentActivity} />;
            default:
                return <HomeTab user={user} mainTasks={mainTasks} onPromoClaim={handlePromoClaim} theme={theme} onThemeToggle={handleThemeToggle} completedTasks={completedTasks} pendingCheckTasks={pendingCheckTasks} onNavigate={setActiveTab} {...taskHandlers} />;
        }
    };

    return (
        <div className="mobile-container w-full max-w-md h-[100dvh] mx-auto relative overflow-hidden flex flex-col">
            <main className="flex-1 overflow-y-auto pb-20">
                {renderTabContent()}
            </main>

            <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
            <Notification message={notification.message} show={notification.show} type={notification.type} />
        </div>
    );
};

export default App;
