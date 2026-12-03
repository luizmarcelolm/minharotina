import { describe, expect, it } from "vitest";
import { membershipFor, type Creator } from "./groups";

const superadmin: Creator = { id: "s", role: "superadmin", createdBy: null, groupId: null };
const admin: Creator = { id: "a1", role: "admin", createdBy: "s", groupId: "a1" };

describe("família da conta nova", () => {
  it("filho convidado por admin entra na família do admin", () => {
    expect(membershipFor(admin, "user", "u1")).toEqual({ groupId: "a1", createdBy: "a1" });
  });
  it("filho convidado pelo superadmin fica sem família", () => {
    expect(membershipFor(superadmin, "user", "u1")).toEqual({ groupId: null, createdBy: "s" });
  });
  it("admin convidado pelo superadmin funda uma família nova", () => {
    expect(membershipFor(superadmin, "admin", "a2")).toEqual({ groupId: "a2", createdBy: "s" });
  });
  it("admin convidado por admin entra na mesma família, ao lado dele na árvore", () => {
    expect(membershipFor(admin, "admin", "a2")).toEqual({ groupId: "a1", createdBy: "s" });
  });
  it("o co-admin convida filho para a mesma família", () => {
    const coAdmin: Creator = { id: "a2", role: "admin", createdBy: "s", groupId: "a1" };
    expect(membershipFor(coAdmin, "user", "u2")).toEqual({ groupId: "a1", createdBy: "a2" });
  });
  it("admin sem família gravada cai na própria", () => {
    expect(membershipFor({ ...admin, groupId: null }, "user", "u1").groupId).toBe("a1");
  });
});
