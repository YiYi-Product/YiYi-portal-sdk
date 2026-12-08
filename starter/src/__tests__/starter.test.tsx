import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryStorageAdapter, createPortalClient } from "@yiyi/portal-sdk";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { createMockPortalFetch } from "../mocks/mockFetch";

afterEach(() => {
  cleanup();
});

function createTestClient(opts?: { webPlayerEnabled?: boolean }) {
  return createPortalClient({
    baseUrl: "",
    storage: createMemoryStorageAdapter(),
    fetch: createMockPortalFetch({ webPlayerEnabled: opts?.webPlayerEnabled }),
  });
}

describe("yiyi-portal-starter end-to-end native UI flows", () => {
  it("logs in via mock mode, displays portal overview, completes captcha check-in, and renders safe client import links", async () => {
    const client = createTestClient();
    render(<App client={client} />);

    const usernameInput = await screen.findByPlaceholderText("输入用户名");
    const passwordInput = screen.getByPlaceholderText("输入密码");
    fireEvent.change(usernameInput, { target: { value: "demo" } });
    fireEvent.change(passwordInput, { target: { value: "demo123" } });
    fireEvent.submit(screen.getByTestId("login-password-form"));

    // Overview page appears
    expect(await screen.findByText("每日签到")).toBeTruthy();
    expect(screen.getByText("160")).toBeTruthy();

    // Perform captcha check-in (7 + 8 = 15)
    fireEvent.click(screen.getByRole("button", { name: "获取签到验证码" }));
    expect(await screen.findByText("7 + 8 = ?")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("答案"), { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "签到" }));
    expect(await screen.findByText(/签到成功！获得 15 积分/)).toBeTruthy();

    // Switch to Clients tab
    fireEvent.click(screen.getByRole("button", { name: "客户端线路" }));
    expect(await screen.findByText("香港主力直连")).toBeTruthy();
    const infuseLink = screen.getAllByRole("link", { name: /导入 Infuse/ })[0] as HTMLAnchorElement;
    expect(infuseLink.getAttribute("href")).toMatch(/^infuse:\/\/x-callback-url\/add-emby/);
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("shows explicit /admin/ escape link on ADMIN_USE_OFFICIAL_CONSOLE error", async () => {
    const client = createTestClient();
    render(<App client={client} />);

    fireEvent.change(await screen.findByPlaceholderText("输入用户名"), { target: { value: "admin" } });
    fireEvent.change(screen.getByPlaceholderText("输入密码"), { target: { value: "secret" } });
    fireEvent.submit(screen.getByTestId("login-password-form"));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("/admin/");
    const escapeLink = screen.getByRole("link", { name: /前往官方管理后台/ }) as HTMLAnchorElement;
    expect(escapeLink.getAttribute("href")).toBe("/admin/");
  });

  it("completes TOTP MFA challenge flow cleanly", async () => {
    const client = createTestClient();
    render(<App client={client} />);

    fireEvent.change(await screen.findByPlaceholderText("输入用户名"), { target: { value: "mfa" } });
    fireEvent.change(screen.getByPlaceholderText("输入密码"), { target: { value: "demo123" } });
    fireEvent.submit(screen.getByTestId("login-password-form"));

    const mfaForm = await screen.findByTestId("login-mfa-form");
    fireEvent.change(screen.getByPlaceholderText("6 位验证码 / 恢复码"), { target: { value: "123456" } });
    fireEvent.submit(mfaForm);

    expect(await screen.findByText("账号有效期")).toBeTruthy();
  });

  it("renders all 6 self-rendered native modules (player, subscriptions, cloud, appletv, security, sessions) with zero iframes", async () => {
    const client = createTestClient();
    await client.auth.login("demo", "demo123");
    render(<App client={client} />);

    // 1. Native Web Player
    fireEvent.click(await screen.findByRole("button", { name: "网页播放器" }));
    expect(await screen.findByTestId("native-player-page")).toBeTruthy();
    expect(await screen.findByText("最新入库 · 电影")).toBeTruthy();
    expect(screen.getAllByText("星际穿越").length).toBeGreaterThan(0);
    // Open item detail and start playback
    fireEvent.click(screen.getAllByText("详情")[0]);
    expect(await screen.findByTestId("player-detail-view")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /继续播放/ }));
    expect(await screen.findByTestId("player-stage")).toBeTruthy();
    expect(document.querySelector("video")).not.toBeNull();
    expect(document.querySelector("iframe")).toBeNull();

    // 2. Native Subscriptions
    fireEvent.click(screen.getByRole("button", { name: "追更与求片" }));
    expect(await screen.findByTestId("native-subscriptions-page")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /我的订阅/ }));
    expect(await screen.findByText("沙丘2")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();

    // 3. Native Personal Cloud 302
    fireEvent.click(screen.getByRole("button", { name: "个人网盘 302" }));
    expect(await screen.findByTestId("native-cloud-page")).toBeTruthy();
    expect(await screen.findByText(/主力 115 会员/)).toBeTruthy();
    expect(screen.getByText("115-demo***01")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();

    // 4. Native Apple TV
    fireEvent.click(screen.getByRole("button", { name: "Apple TV" }));
    expect(await screen.findByTestId("native-appletv-page")).toBeTruthy();
    expect(await screen.findByText("客厅 Apple TV")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /生成配对模块/ }));
    expect(await screen.findByText(/Surge \(\.sgmodule\)/)).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();

    // 5. Native Security Center
    fireEvent.click(screen.getByRole("button", { name: "安全中心" }));
    expect(await screen.findByTestId("native-security-page")).toBeTruthy();
    expect(await screen.findByText("安全换绑 Telegram")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();

    // 6. Native Active Sessions
    fireEvent.click(screen.getByRole("button", { name: "登录设备" }));
    expect(await screen.findByTestId("native-sessions-page")).toBeTruthy();
    expect(await screen.findByText(/Apple TV 4K/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /踢出全部其他设备/ }));
    await waitFor(() => {
      expect(screen.queryByText(/Apple TV 4K/)).toBeNull();
    });
    expect(document.querySelector("iframe")).toBeNull();
  });
});
