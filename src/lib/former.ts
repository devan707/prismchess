/** Who keeps what a player left behind when they deleted their account. The same id is in
 *  20261231100000_delete_account.sql. */
export const FORMER = "f0f0f0f0-0000-4000-8000-000000000001";
export const isFormer = (id: string | null | undefined): boolean => id === FORMER;
