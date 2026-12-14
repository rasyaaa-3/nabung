import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { startAutoSync } from './services/sync';
import DashboardPage from './pages/DashboardPage';
import TransactionPage from './pages/TransactionPage';
import BudgetPage from './pages/BudgetPage';
import WishlistPage from './pages/WishlistPage';
import ChatbotPage from './pages/ChatbotPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  useEffect(() => {
    startAutoSync();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="transaksi" element={<TransactionPage />} />
          <Route path="anggaran" element={<BudgetPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="chat" element={<ChatbotPage />} />
          <Route path="pengaturan" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
