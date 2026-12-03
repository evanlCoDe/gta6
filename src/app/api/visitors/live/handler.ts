import { getVisitorStore } from "@/lib/visitor-store";

export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

export async function GET(request: Request) {
  const store = getVisitorStore();

  // A plain fetch asks for the current total; EventSource asks for a stream.
  if (!request.headers.get("accept")?.includes("text/event-stream")) {
    return new Response(`data: ${store.count}\n\n`, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  }

  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    store.online = Math.max(0, store.online - 1);
    if (timer) clearInterval(timer);
    try {
      controllerRef?.close();
    } catch {
      // The client may already have closed the stream.
    }
  };

  store.online += 1;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;

      const send = () => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ count: store.count, online: store.online })}\n\n`,
            ),
          );
        } catch {
          cleanup();
        }
      };

      request.signal.addEventListener("abort", cleanup);
      send();
      timer = setInterval(send, 15000);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
