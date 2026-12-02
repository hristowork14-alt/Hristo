// OpenNext adapter config for Cloudflare. No incremental cache: every page here is dynamic
// (client-rendered or API), so nothing needs R2/KV.
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig({});
