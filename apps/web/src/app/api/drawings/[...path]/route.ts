import { NextResponse, type NextRequest } from "next/server";
import {
  DRAWING_ACCESS_COOKIE,
  createDrawingAccess,
  drawingAccessCookie,
  hasDrawingAccess,
} from "@/server/drawings/access";
import { drawingCacheControl, isDrawingDescriptor, readDrawingFile } from "@/server/drawings/store";
import { getCurrentUser } from "@/server/session";

type Params = Promise<{ path: string[] }>;

/**
 * Tiles of the drawings, only for signed-in users: they are the client's drawings.
 *
 * - The descriptor of a sheet always checks the session and hands out a short signed pass;
 *   its tiles only check the pass, without a database query each (revisión F7.5, M2).
 * - The descriptor asks every time (`no-cache` + `ETag`, 304 only after checking the session);
 *   the tiles stay a day in the browser, which forgets them on sign-out (M4, see
 *   `drawingCacheControl`). Never in a shared cache (`private`).
 */
export async function GET(request: NextRequest, { params }: { params: Params }) {
  const segments = (await params).path;
  const access = request.cookies.get(DRAWING_ACCESS_COOKIE)?.value;
  const passed = !isDrawingDescriptor(segments) && hasDrawingAccess(access);
  if (!passed && !(await getCurrentUser())) {
    return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  }
  const file = await readDrawingFile(segments);
  if (!file) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const headers = {
    "Cache-Control": drawingCacheControl(segments),
    ETag: file.etag,
    "X-Content-Type-Options": "nosniff",
  };
  const response =
    request.headers.get("If-None-Match") === file.etag
      ? new NextResponse(null, { status: 304, headers })
      : new NextResponse(new Uint8Array(file.body), {
          headers: { ...headers, "Content-Type": file.contentType },
        });
  if (!passed) response.cookies.set(drawingAccessCookie(createDrawingAccess()));
  return response;
}
