import { ImageResponse } from "next/og";

const ALLOWED = new Set([180, 192, 512]);

export async function GET(_req: Request, ctx: RouteContext<"/icons/[size]">) {
  const { size: raw } = await ctx.params;
  const size = Number(raw);
  if (!ALLOWED.has(size)) return new Response("Not found", { status: 404 });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#050505",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: size * 0.62,
            height: size * 0.62,
            borderRadius: size * 0.16,
            border: `${Math.max(4, size * 0.03)}px solid #d4a93a`,
            color: "#e8c266",
            fontSize: size * 0.42,
            fontWeight: 700,
            fontFamily: "serif",
          }}
        >
          C
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
