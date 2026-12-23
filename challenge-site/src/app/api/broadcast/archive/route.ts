import { publicName } from '@/lib/public-name';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { readSessionFromCookies } from '@/lib/auth-session';
import {
  buildBroadcastAudience,
  isWorkgroupParticipant,
  listBroadcastArchiveEntries,
} from '@/lib/dp-broadcast-store';
import { jsonError } from '@/lib/dp-admin-api';

async function requireArchiveViewer() {
  const cookieStore = await cookies();
  const session = await readSessionFromCookies(cookieStore);
  if (!session?.userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: 'auth_required', message: 'Sign in to view the archive.' },
        { status: 401 },
      ),
    };
  }

  const isMember = await isWorkgroupParticipant(session.userId);
  if (!isMember) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          error: 'forbidden',
          message: 'Workgroup membership is required to view the archive.',
        },
        { status: 403 },
      ),
    };
  }

  const audience = await buildBroadcastAudience();
  const viewer =
    audience.find((row) => row.userId === session.userId) ||
    ({
      key: session.userId,
      userId: session.userId,
      userName: publicName([session.displayName, session.username], 'Participant'),
      email: session.email || null,
      workgroups: [],
      workgroupIds: [],
      workgroupDetails: [],
      joinedAt: null,
    } as const);

  return { ok: true as const, viewer, session };
}

export async function GET() {
  const auth = await requireArchiveViewer();
  if (!auth.ok) return auth.response;

  const entries = await listBroadcastArchiveEntries();
  return NextResponse.json({ ok: true, entries });
}

export async function POST() {
  return jsonError('Method not allowed.', 405, 'method_not_allowed');
}
