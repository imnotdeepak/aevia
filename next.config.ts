import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // Dashboard pages are dynamic (the layout checks the session), so by default every tab switch
    // waits on the server. Their pages hold no data of their own (it lives in the shared layout),
    // so a visited tab can be reused from the browser for a while. Server actions that call
    // revalidatePath clear this cache, so saved changes still show up.
    staleTimes: { dynamic: 300 },
  },
  // Tasks and Board became the two views of the Plan tab; keep old links and bookmarks working.
  async redirects() {
    return [
      { source: '/app/tasks', destination: '/app/plan?view=week', permanent: false },
      { source: '/app/board', destination: '/app/plan?view=board', permanent: false },
    ];
  },
};

export default nextConfig;
