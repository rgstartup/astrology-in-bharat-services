import { describe, expect, it, vi } from "vitest";
import { UpdateAccountPictureUseCase } from "../use-cases/update-account-picture.usecase";
import { StorageService } from "@/external/storage";
import { MediaSource } from "@/internal/media/enum";
import { ResourceNotFoundError } from "@/shared/errors";
import type { DrizzleDb } from "@/core/drizzledb/drizzle.types";

describe("UpdateAccountPictureUseCase", () => {
  const mockFile = {
    originalname: "avatar.png",
    mimetype: "image/png",
    buffer: Buffer.from("fake"),
    size: 1024,
  } as Express.Multer.File;

  const mockUploadResult = {
    secureUrl: "https://cdn.example.com/client_avatar_7.png",
    key: "client_avatar_7",
    checksum: "abc123",
    mimeType: "image/png",
    originalFilename: "avatar.png",
    size: 1024,
    provider: "cloudinary",
  };

  function createHarness(options: {
    accountRow?: {
      id: number;
      user_id: number;
      name: string | null;
      avatar_id: number | null;
    };
    updateMediaReturn?: Array<{ id: number }>;
    insertMediaReturn?: Array<{ id: number }>;
  }) {
    const insertValues = vi.fn().mockReturnValue({
      returning: vi
        .fn()
        .mockResolvedValue(options.insertMediaReturn ?? [{ id: 99 }]),
    });

    const updateSetCalls: Array<Record<string, unknown>> = [];
    const tx = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi
              .fn()
              .mockResolvedValue(
                options.accountRow ? [options.accountRow] : [],
              ),
          }),
        }),
      }),
      update: vi.fn().mockImplementation(() => ({
        set: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
          updateSetCalls.push(payload);
          return {
            where: vi.fn().mockReturnValue({
              returning: vi
                .fn()
                .mockResolvedValue(options.updateMediaReturn ?? [{ id: 42 }]),
            }),
          };
        }),
      })),
      insert: vi.fn().mockReturnValue({
        values: insertValues,
      }),
    };

    const db = {
      transaction: vi.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as DrizzleDb;

    const storageService = {
      upload: vi.fn().mockResolvedValue(mockUploadResult),
    } as unknown as StorageService;

    const useCase = new UpdateAccountPictureUseCase(storageService, db);

    return { useCase, tx, insertValues, updateSetCalls, storageService };
  }

  it("inserts a new media row on first-time upload (avatar_id is null)", async () => {
    const { useCase, tx, insertValues, updateSetCalls } = createHarness({
      accountRow: { id: 7, user_id: 101, name: "Aarav", avatar_id: null },
      insertMediaReturn: [{ id: 99 }],
    });

    const result = await useCase.execute(7, mockFile);

    expect(tx.insert).toHaveBeenCalledTimes(1);
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        url: mockUploadResult.secureUrl,
        source: MediaSource.CLOUDINARY,
        alt_text: "Aarav",
        created_at: expect.any(Date),
        updated_at: expect.any(Date),
      }),
    );
    expect(updateSetCalls).toHaveLength(2);
    expect(updateSetCalls[0]).toEqual(
      expect.objectContaining({ avatar_id: 99 }),
    );
    expect(updateSetCalls[1]).toEqual(
      expect.objectContaining({ avatar_id: 99 }),
    );
    expect(result).toEqual({
      success: true,
      message: "Picture uploaded successfully",
      avatar_url: mockUploadResult.secureUrl,
      avatar_media: { id: 99 },
    });
  });

  it("updates existing media row when avatar_id exists", async () => {
    const { useCase, tx, updateSetCalls } = createHarness({
      accountRow: { id: 7, user_id: 101, name: "Diya", avatar_id: 42 },
      updateMediaReturn: [{ id: 42 }],
    });

    const result = await useCase.execute(7, mockFile);

    expect(tx.insert).not.toHaveBeenCalled();
    expect(updateSetCalls[0]).toEqual(
      expect.objectContaining({
        url: mockUploadResult.secureUrl,
        source: MediaSource.CLOUDINARY,
        alt_text: "Diya",
        updated_at: expect.any(Date),
      }),
    );
    expect(result.avatar_media).toEqual({ id: 42 });
  });

  it("falls back to inserting a new media row when existing avatar_id is stale", async () => {
    const { useCase, tx } = createHarness({
      accountRow: { id: 7, user_id: 101, name: null, avatar_id: 404 },
      updateMediaReturn: [],
      insertMediaReturn: [{ id: 120 }],
    });

    const result = await useCase.execute(7, mockFile);

    expect(tx.insert).toHaveBeenCalledTimes(1);
    expect(result.avatar_media).toEqual({ id: 120 });
  });

  it("throws ResourceNotFoundError when client account does not exist", async () => {
    const { useCase } = createHarness({ accountRow: undefined });

    await expect(useCase.execute(999, mockFile)).rejects.toBeInstanceOf(
      ResourceNotFoundError,
    );
  });
});
