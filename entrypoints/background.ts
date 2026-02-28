import { convert } from 'html-to-text';

export default defineBackground(() => {
  console.log('AI Planner Courier: Service Worker Active');

  // Utility to clean Canvas HTML for AI consumption
  const cleanDescription = (html: string | null) => {
    if (!html) return '';
    return convert(html, {
      wordwrap: 130,
      selectors: [
        { selector: 'a', options: { ignoreHref: true } },
        { selector: 'img', format: 'skip' },
      ],
    });
  };

  // Resilient fetch wrapper with Rate Limiting and Expiry detection
  const secureFetch = async (url: string) => {
    const response = await fetch(url);
    
    // Handle Token Expiry (404/401)
    if (response.status === 401) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: '/icon/128.png',
        title: 'Canvas Session Expired',
        message: 'Please refresh your Canvas tab to re-authenticate.',
      });
      throw new Error('UNAUTHORIZED');
    }

    // Respect Canvas Leaky Bucket Rate Limiting
    const quota = parseFloat(response.headers.get('X-Rate-Limit-Remaining') || '20');
    if (quota < 5) {
      console.warn("Rate limit low, pausing...");
      await new Promise(r => setTimeout(r, 2000));
    }

    return response.json();
  };

  // Main Message Listener
  browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'START_SYNC') {
      (async () => {
        try {
          const config = await storage.getItem<{canvasUrl: string, appToken: string}>('local:config');
          if (!config || !config.canvasUrl || !config.appToken) {
            throw new Error('Missing config');
          }
          const { canvasUrl, appToken } = config;
          
          // 1. Fetch active courses
          const courses = await secureFetch(`${canvasUrl}/api/v1/courses?enrollment_state=active`);
          
          let allAssignments: any[] = [];

          // 2. Sequential Loop (Best for Rate Limits)
          for (const course of courses) {
            if (!course.id) continue;
            
            // Note: Add ?updated_since=... here for differential sync
            const rawData = await secureFetch(`${canvasUrl}/api/v1/courses/${course.id}/assignments`);
            
            const normalized = rawData.map((a: any) => ({
              external_id: `canvas_${a.id}`,
              course_name: course.name,
              title: a.name,
              due_at: a.due_at,
              points: a.points_possible,
              description_text: cleanDescription(a.description),
              url: a.html_url
            }));
            
            allAssignments = [...allAssignments, ...normalized];
          }

          // 3. Handoff to AI Planner Backend
          const syncResponse = await fetch('https://api.your-ai-planner.com/v1/sync/canvas', {
            method: 'POST',
            headers: { 
              'Authorization': `Bearer ${appToken}`,
              'Content-Type': 'application/json' 
            },
            body: JSON.stringify({ 
              meta: { school_domain: canvasUrl, sync_timestamp: new Date().toISOString() },
              assignments: allAssignments 
            })
          });

          sendResponse({ status: 'success', count: allAssignments.length });
        } catch (err: any) {
          sendResponse({ status: 'error', message: err.message });
        }
      })();
      return true; // Keep the messaging channel open for sendResponse
    }
  });
});
