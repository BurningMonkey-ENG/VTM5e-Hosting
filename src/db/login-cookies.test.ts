import { expect, it } from "vitest";

import { loginCookie } from "./login-cookies";

const OPTIONS = { path: "/", sameSite: "lax", maxAge: 34560000 } as const;

it("ends the login with the browser session unless someone asked to stay logged in", () => {
  expect(loginCookie(OPTIONS, false)).toEqual({ path: "/", sameSite: "lax" });
  expect(loginCookie(OPTIONS, true)).toEqual(OPTIONS);
});

it("still deletes cookies on logout", () => {
  expect(loginCookie({ ...OPTIONS, maxAge: 0 }, false)).toEqual({ ...OPTIONS, maxAge: 0 });
});
