import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useCanvasAccess } from '../../hooks/useCanvasAccess';

type AppState = 'LOGGED_OUT' | 'READY_TO_SYNC' | 'SYNCING' | 'SUCCESS';

export default function App() {
  const [appState, setAppState] = useState<AppState>('LOGGED_OUT');
  const [canvasUrl, setCanvasUrl] = useState('');
  const [appToken, setAppToken] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const { hasAccess, checkAccess, requestAccess } = useCanvasAccess();

  useEffect(() => {
    storage.getItem<{canvasUrl: string, appToken: string}>('local:config').then((config) => {
      if (config?.canvasUrl && config?.appToken) {
        setCanvasUrl(config.canvasUrl);
        setAppToken(config.appToken);
        setAppState('READY_TO_SYNC');
        checkAccess(config.canvasUrl);
      }
    });
  }, []);

  const saveConfig = async () => {
    try {
      new URL(canvasUrl); // Validates URL somewhat
      await storage.setItem('local:config', { canvasUrl, appToken });
      
      const granted = await requestAccess(canvasUrl);
      if (granted) {
        setAppState('READY_TO_SYNC');
      } else {
        setStatusMessage('Permission to access Canvas URL was denied.');
      }
    } catch (e) {
      setStatusMessage('Please enter a valid URL.');
    }
  };

  const syncMutation = useMutation({
    mutationFn: async () => {
      return new Promise((resolve, reject) => {
        browser.runtime.sendMessage({ action: 'START_SYNC' }, (response) => {
          if (!response) {
            reject(new Error('No response from background script.'));
          } else if (response.status === 'error') {
            reject(new Error(response.message || 'Sync failed.'));
          } else {
            resolve(response);
          }
        });
      });
    },
    onMutate: () => {
      setAppState('SYNCING');
      setStatusMessage('Extracting assignments...');
    },
    onSuccess: (data: any) => {
      setAppState('SUCCESS');
      setStatusMessage(`Successfully synced ${data?.count || 0} assignments!`);
    },
    onError: (error: any) => {
      setAppState('READY_TO_SYNC');
      setStatusMessage(`Error: ${error.message}`);
    }
  });

  return (
    <div className="w-[350px] p-6 bg-slate-50 text-slate-900 font-sans shadow-lg rounded-xl">
      <div className="flex items-center mb-4">
        <div className="bg-blue-600 w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-lg mr-3 shadow-sm">AI</div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800">Planner Courier</h1>
      </div>

      {appState === 'LOGGED_OUT' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Canvas School URL</label>
            <input 
              className="w-full border-slate-300 rounded-lg p-2.5 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition" 
              placeholder="e.g. https://canvas.instructure.com"
              value={canvasUrl}
              onChange={(e) => setCanvasUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">AI Planner JWT Token</label>
            <input 
              className="w-full border-slate-300 rounded-lg p-2.5 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition" 
              placeholder="Bearer Token"
              type="password"
              value={appToken}
              onChange={(e) => setAppToken(e.target.value)}
            />
          </div>
          <button 
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg shadow-md transition transform active:scale-95"
            onClick={saveConfig}
          >
            Connect & Authorize
          </button>
          {statusMessage && <p className="text-red-500 text-xs text-center font-medium mt-2">{statusMessage}</p>}
        </div>
      )}

      {appState !== 'LOGGED_OUT' && (
        <div className="space-y-5">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Domain</span>
              <span className="text-xs font-semibold px-2 py-1 bg-green-100 text-green-700 rounded-md">Connected</span>
            </div>
            <p className="text-sm font-medium text-slate-800 truncate" title={canvasUrl}>{canvasUrl}</p>
          </div>
          
          <button 
            onClick={() => syncMutation.mutate()}
            disabled={appState === 'SYNCING'}
            className={`w-full font-bold py-3 rounded-xl shadow-md transition transform ${
              appState === 'SYNCING' 
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed' 
                : 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95'
            }`}
          >
            {appState === 'SYNCING' ? 'Syncing...' : 'Start Full Sync'}
          </button>

          {statusMessage && (
            <div className={`p-3 rounded-lg text-sm font-medium text-center ${
              appState === 'SUCCESS' ? 'bg-green-50 text-green-700 border border-green-200' : 
              appState === 'SYNCING' ? 'bg-blue-50 text-blue-700 border border-blue-200 animate-pulse' : 
              'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {statusMessage}
            </div>
          )}

          <div className="pt-2 text-center">
            <button 
              className="text-xs text-slate-500 hover:text-slate-800 underline transition"
              onClick={() => {
                storage.removeItem('local:config');
                setCanvasUrl('');
                setAppToken('');
                setAppState('LOGGED_OUT');
                setStatusMessage('');
              }}
            >
              Disconnect / Change Account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
