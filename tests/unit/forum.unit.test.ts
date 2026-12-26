import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as reply from "@/app/api/forum/replies/[id]/route";
import * as threads from "@/app/api/forum/threads/route";
import * as thread from "@/app/api/forum/threads/[id]/route";
import * as lock from "@/app/api/forum/threads/[id]/lock/route";
import * as pin from "@/app/api/forum/threads/[id]/pin/route";
import * as replies from "@/app/api/forum/threads/[id]/replies/route";
import * as upvote from "@/app/api/forum/threads/[id]/upvote/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { db } from "./helpers/fake-prisma";
import { requestAs, seedTwoSchools } from "./helpers/two-schools";

const { ADMIN, TEACHER, STUDENT } = ROLES;
type Handler = (request: never, context: never) => Promise<Response>;
const call = async (handler: Handler, role: Role, id = "a-thread", body?: unknown) =>
  handler(
    (await requestAs(role, body ? "POST" : "GET", "/x", body)) as never,
    { params: Promise.resolve({ id }) } as never
  );
const row = (model: string, id: string) => db.rows(model).find((item) => item.id === id)!;

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
});

describe("forum", () => {
  it("siswa tidak bisa mengunci, menyematkan, atau menghapus diskusi orang lain", async () => {
    row("ForumThread", "a-thread").authorId = "a-teacher";
    for (const handler of [lock.POST, pin.POST, thread.DELETE]) {
      expect((await call(handler, STUDENT, "a-thread", {})).status).toBe(403);
    }
    expect((await call(thread.PATCH, STUDENT, "a-thread", { title: "x" })).status).toBe(403);
    expect((await call(thread.PATCH, ADMIN, "a-thread", { title: "x" })).status).toBe(403);
    expect((await call(thread.DELETE, TEACHER, "a-thread", {})).status).toBe(200);
  });

  it("diskusi khusus kelas lain tidak terlihat siswa", async () => {
    row("ForumThread", "a-thread").classId = "kelas-lain";
    expect((await call(thread.GET, STUDENT)).status).toBe(404);
    expect((await call(replies.POST, STUDENT, "a-thread", { content: "x" })).status).toBe(404);
    expect((await (await call(threads.GET, STUDENT)).json()).data).toEqual([]);
    expect((await (await call(replies.GET, STUDENT)).json()).data).toEqual([]);
    expect((await call(upvote.POST, STUDENT, "a-thread", {})).status).toBe(404);
  });

  it("satu orang satu suka, tekan lagi untuk batal", async () => {
    const press = async () =>
      (await (await call(upvote.POST, STUDENT, "a-thread", { delta: 99 })).json()).data;
    expect(await press()).toMatchObject({ upvotes: 1, upvoted: true });
    expect(await press()).toMatchObject({ upvotes: 0, upvoted: false });
  });

  it("yang bertanya memilih satu jawaban terbaik, lalu diskusinya terjawab", async () => {
    db.insert("ForumReply", {
      id: "kedua",
      threadId: "a-thread",
      content: "x",
      authorId: "a-teacher",
      authorRole: "TEACHER",
    });
    const accept = { isAcceptedAnswer: true };
    expect((await call(reply.PATCH, STUDENT, "a-reply", accept)).status).toBe(200);
    expect((await call(reply.PATCH, STUDENT, "kedua", accept)).status).toBe(200);
    expect(row("ForumReply", "a-reply").isAcceptedAnswer).toBe(false);
    expect(row("ForumThread", "a-thread").status).toBe("RESOLVED");
    expect((await call(reply.PATCH, STUDENT, "kedua", { content: "ubah" })).status).toBe(403);
  });

  it("balasan mengabari penulis diskusi dan menghapusnya mengurangi hitungan", async () => {
    const sent = await call(replies.POST, TEACHER, "a-thread", {
      content: "Coba lihat bab 2",
      isAcceptedAnswer: true,
      upvotes: 50,
    });
    const { data } = await sent.json();
    expect(data).toMatchObject({ isAcceptedAnswer: false, upvotes: 0 });
    expect(
      db.rows("Notification").filter((item) => item.recipientId === "a-student").at(-1)
    ).toMatchObject({ title: "Diskusimu dibalas" });
    expect(row("ForumThread", "a-thread").replyCount).toBe(1);
    expect((await call(reply.DELETE, STUDENT, data.id, {})).status).toBe(403);
    expect((await call(reply.DELETE, TEACHER, data.id, {})).status).toBe(200);
    expect(row("ForumThread", "a-thread").replyCount).toBe(0);
  });

  it("teks kosong ditolak", async () => {
    expect((await call(replies.POST, STUDENT, "a-thread", { content: "  " })).status).toBe(400);
    expect(
      (await call(threads.POST, STUDENT, "x", { title: " ", content: "a", subjectId: "a-subject" }))
        .status
    ).toBe(400);
  });
});
