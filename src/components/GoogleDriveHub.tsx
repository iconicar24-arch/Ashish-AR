import { useState, useEffect } from 'react';
import { Cloud, CloudUpload, CloudDownload, LogOut, CheckCircle, AlertCircle, RefreshCw, Disc } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  backupLedgerToDrive, 
  restoreLedgerFromDrive 
} from '../utils/googleDrive';
import { Invoice } from '../types';

interface GoogleDriveHubProps {
  invoices: Invoice[];
  onRestoreSuccess: (restoredInvoices: Invoice[]) => void;
}

export default function GoogleDriveHub({ invoices, onRestoreSuccess }: GoogleDriveHubProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    // Initialize the Google Auth listener
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setIsLoading(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setStatusMessage({ type: 'success', text: 'Successfully connected to Google Drive!' });
      }
    } catch (error: any) {
      console.error('Google Auth Failed', error);
      setStatusMessage({ type: 'error', text: 'Connection failed. Please verify popup permissions.' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    setIsSyncing(true);
    setStatusMessage(null);
    try {
      await logout();
      setUser(null);
      setToken(null);
      setStatusMessage({ type: 'info', text: 'Disconnected from Google Drive.' });
    } catch (error) {
      console.error('Sign Out Failed', error);
      setStatusMessage({ type: 'error', text: 'Sign-out failed.' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleBackup = async () => {
    if (invoices.length === 0) {
      setStatusMessage({ type: 'error', text: 'Nothing to backup. Your invoice ledger is currently empty.' });
      return;
    }

    setIsSyncing(true);
    setStatusMessage({ type: 'info', text: 'Uploading ledger backup to Google Drive...' });
    try {
      const fileName = await backupLedgerToDrive(invoices);
      setStatusMessage({ 
        type: 'success', 
        text: `Ledger backup successfully saved inside 'Invoice Pro/${fileName}'` 
      });
    } catch (error: any) {
      console.error('Backup failed', error);
      setStatusMessage({ 
        type: 'error', 
        text: 'Backup failed. Make sure your Google Drive permissions are granted.' 
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestore = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to restore your invoice ledger from Google Drive? This will overwrite your current browser ledger with the cloud backup.'
    );
    if (!confirmed) return;

    setIsSyncing(true);
    setStatusMessage({ type: 'info', text: 'Fetching ledger from Google Drive...' });
    try {
      const restored = await restoreLedgerFromDrive();
      if (restored && Array.isArray(restored)) {
        onRestoreSuccess(restored);
        setStatusMessage({ 
          type: 'success', 
          text: `Successfully restored ${restored.length} invoices from Google Drive cloud backup!` 
        });
      } else {
        setStatusMessage({ 
          type: 'error', 
          text: 'No ledger backup file found. Create a backup first.' 
        });
      }
    } catch (error: any) {
      console.error('Restore failed', error);
      setStatusMessage({ 
        type: 'error', 
        text: 'Failed to restore ledger. Please try again.' 
      });
    } finally {
      setIsSyncing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#1c1c1e] rounded-3xl border border-slate-200/50 dark:border-slate-800/50 p-6 flex justify-center items-center h-28">
        <RefreshCw className="w-5 h-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c1e] rounded-3xl border border-slate-200/50 dark:border-slate-800/50 p-6 shadow-sm relative overflow-hidden transition-all duration-300">
      {/* Background Subtle Gradient Accents */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50/30 dark:bg-blue-950/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-2xl text-blue-600 dark:text-blue-400">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Google Drive Cloud Integration
              {user && (
                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 font-extrabold px-2.5 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-900/50 uppercase tracking-wider">
                  Live Sync Active
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
              {user 
                ? `Logged in as ${user.email}. You can backup your invoice ledger, restore client files, and save individual print-ready TXT / JSON receipts straight to Google Drive.`
                : 'Connect your secure Google Account to unlock safe ledger backups, seamless multi-device transfers, and direct invoice exports straight to your own personal Google Drive.'}
            </p>
          </div>
        </div>

        <div>
          {user ? (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleBackup}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm shadow-blue-100 dark:shadow-none"
              >
                <CloudUpload className="w-4 h-4" />
                Backup Ledger
              </button>

              <button
                onClick={handleRestore}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-[#2c2c2e] dark:hover:bg-[#3a3a3c] disabled:opacity-50 text-slate-800 dark:text-[#f5f5f7] text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                <CloudDownload className="w-4 h-4" />
                Restore Backup
              </button>

              <button
                onClick={handleSignOut}
                disabled={isSyncing}
                className="p-2 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 hover:bg-slate-50 dark:hover:bg-[#2c2c2e] rounded-xl transition-colors cursor-pointer"
                title="Disconnect Google Account"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div>
              {/* COMPLIANT GOOGLE SIGN IN BUTTON */}
              <button 
                onClick={handleSignIn}
                disabled={isSyncing}
                className="gsi-material-button w-full sm:w-auto hover:shadow-md transition-shadow cursor-pointer border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <div className="gsi-material-button-state"></div>
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                      <path fill="none" d="M0 0h48v48H0z"></path>
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents font-sans font-bold text-xs">Sign in with Google</span>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline Notification Banner */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            className={`border rounded-2xl p-3 flex items-center gap-2.5 text-xs font-semibold ${
              statusMessage.type === 'success' 
                ? 'bg-emerald-50/50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-400'
                : statusMessage.type === 'error'
                  ? 'bg-rose-50/50 border-rose-200 text-rose-800 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400'
                  : 'bg-blue-50/50 border-blue-200 text-blue-800 dark:bg-blue-950/20 dark:border-blue-900/50 dark:text-blue-400'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Styled Google Sign-In Material Styles */}
      <style>{`
        .gsi-material-button {
          background-color: white;
          background-image: none;
          color: #1f1f1f;
          font-family: 'Roboto', arial, sans-serif;
          font-size: 14px;
          height: 40px;
          letter-spacing: 0.25px;
          padding: 0 12px;
          position: relative;
          text-align: center;
          vertical-align: middle;
          box-sizing: border-box;
          outline: none;
          transition: background-color .218s, border-color .218s, box-shadow .218s;
        }
        .dark .gsi-material-button {
          background-color: #131314;
          color: #e3e3e3;
        }
        .gsi-material-button-state {
          bottom: 0;
          left: 0;
          opacity: 0;
          position: absolute;
          right: 0;
          top: 0;
          transition: opacity .218s;
        }
        .gsi-material-button:hover .gsi-material-button-state {
          opacity: 0.04;
          background-color: #1f1f1f;
        }
        .dark .gsi-material-button:hover .gsi-material-button-state {
          background-color: #e3e3e3;
        }
        .gsi-material-button-content-wrapper {
          align-items: center;
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          height: 100%;
          justify-content: center;
          position: relative;
          width: 100%;
        }
        .gsi-material-button-icon {
          height: 20px;
          margin-right: 12px;
          min-width: 20px;
          width: 20px;
        }
        .gsi-material-button-contents {
          flex-grow: 1;
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
}
