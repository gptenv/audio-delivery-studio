# Audio Delivery Studio

[Live workspace](https://audio-delivery-studio.pages.dev/) for PCM WAV analysis and clip delivery.

Import mono or stereo integer PCM WAV at 16, 24 or 32 bits. Review sample peaks, unweighted RMS, clipped samples and silence intervals. Supply split times in seconds to export WAV clips, Audacity-style labels and a JSON report in a ZIP. Measurements do not include LUFS or true peak. Exported clips retain PCM samples and format, but omit ancillary WAV metadata.

Free browser processing supports one file up to 50 MiB. The paid API supports up to eight files and 8 MiB combined for 20 USDC on Base. Stripe checkout requires STUDIO_STRIPE_SECRET_KEY. Manual instructions are at /payments. Paid requests send audio to the service.

The synthetic example includes a LoaF archive and verified PNGSpeak and gptgif carriers created with Media Lab. The hosted service exports ZIP files.

## Development

Run npm ci, npm test and npm run build:pages. Deploy pages/ to Cloudflare Pages with nodejs_compat. The MCP endpoint is /mcp. POST /v1/preview accepts one file with name, wav (base64) and marks (seconds). POST /v1/deliver requires x402 payment for batches.

MIT licensed.
