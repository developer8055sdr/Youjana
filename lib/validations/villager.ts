import { z } from "zod";

export const villagerCategorySchema = z.enum([
  "my_villagers",
  "other_villagers",
]);

export const villagerFormSchema = z.object({
  category: villagerCategorySchema,
  wife: z.object({
    fullName: z.string().trim().max(120, "Name is too long (max 120)"),
    aadhaar: z
      .string()
      .trim()
      .regex(
        /^(?:\d{12})?$/,
        "Aadhaar must be empty or exactly 12 digits"
      ),
    voterId: z.string().trim().max(32, "Voter ID is too long (max 32)"),
    referenceNo: z
      .string()
      .trim()
      .max(32, "Reference number is too long (max 32)"),
    voterIdType: z.enum(["epic", "reference"]),
    mobile: z
      .string()
      .trim()
      .regex(
        /^(?:\d{10})?$/,
        "Mobile number must be empty or exactly 10 digits"
      ),
    partNo: z.string().trim().max(30, "Part number is too long (max 30)"),
    serialNo: z.string().trim().max(30, "Serial number is too long (max 30)"),
  }),
  husband: z.object({
    fullName: z.string().trim().max(120, "Name is too long (max 120)"),
    aadhaarLast4: z
      .string()
      .trim()
      .regex(
        /^(?:\d{4})?$/,
        "Husband Aadhaar must be empty or the last 4 digits"
      ),
    voterId: z.string().trim().max(32, "Voter ID is too long (max 32)"),
  }),
  location: z
    .object({
      district: z.string().trim().max(100),
      tehsil: z.string().trim().max(100),
      block: z.string().trim().max(100),
      gramPanchayat: z.string().trim().max(100),
      village: z.string().trim().max(100),
    })
    .optional(),
});

export type VillagerFormValues = z.infer<typeof villagerFormSchema>;