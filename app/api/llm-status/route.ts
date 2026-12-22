import { serverLlmConfig } from "@/lib/server/llm";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = serverLlmConfig();
  const configured = Boolean(
    config.provider &&
      (config.provider === "compatible"
        ? config.baseUrl
        : config.apiKey),
  );

  return Response.json(
    {
      serverConfigured: configured,
      provider: configured ? config.provider : null,
      model: configured ? config.model : null,
      compatibleEndpointConfigured: Boolean(config.baseUrl),
      checked: url.searchParams.get("t") ?? "1",
    },
    { headers: { "cache-control": "no-store" } },
  );
}
