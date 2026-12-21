import { expect, test } from "@playwright/test"
import { states, themes } from "../../demo/states-data"

test("the public page switches between Demo and States, and keeps old links working", async ({ page }) => {
  await page.goto("/")
  const views = page.getByRole("navigation", { name: "Priority Nav examples" })
  const demo = views.getByRole("link", { name: "Demo", exact: true })
  const stand = views.getByRole("link", { name: "States", exact: true })
  await expect(demo).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("slider", { name: "Navigation width" })).toBeVisible()
  await stand.click()
  await expect(page).toHaveURL(/\/\?view=states$/)
  await expect(stand).toHaveAttribute("aria-current", "page")
  await expect(page.locator(".stand-state")).toHaveCount(states.length)
  await expect(page.locator(".stand-cell")).toHaveCount(states.length * themes.length)
  await expect(page.getByRole("slider")).toHaveCount(0)
  await demo.click()
  await expect(demo).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("slider", { name: "Navigation width" })).toBeVisible()

  await page.goto("/states.html")
  await expect(stand).toHaveAttribute("aria-current", "page")
  await expect(page.locator(".stand-state")).toHaveCount(states.length)
})

test("the narrow embed switches in place and tells its host the new height", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("Missing browser test URL")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.setContent(`<style>body{margin:0}iframe{display:block;width:100%;border:0}</style>
    <iframe id="preview" title="Priority Nav"></iframe>
    <script>
      const frame = document.getElementById("preview");
      window.addEventListener("message", event => {
        if (event.source === frame.contentWindow && event.data?.type === "priority-nav:height") {
          frame.height = String(event.data.height);
        }
      });
      frame.src = "${baseURL}/?embed";
    </script>`)
  const host = page.locator("#preview")
  const frame = page.frameLocator("#preview")
  const views = frame.getByRole("navigation", { name: "Priority Nav examples" })
  const demo = views.getByRole("link", { name: "Demo", exact: true })
  const stand = views.getByRole("link", { name: "States", exact: true })
  const reportedHeight = async () => Number(await host.getAttribute("height"))
  const heightMatchesContent = async () => {
    const contentHeight = await frame.locator("main").evaluate(async root => {
      await document.fonts.ready
      return Math.ceil(root.getBoundingClientRect().height)
    })
    return await reportedHeight() === contentHeight
  }
  await expect(frame.getByRole("slider")).toBeVisible()
  await expect.poll(heightMatchesContent).toBe(true)
  const demoHeight = await reportedHeight()

  await stand.click()
  await expect(host).toHaveCount(1)
  await expect(stand).toHaveAttribute("aria-current", "page")
  const picker = frame.getByRole("combobox", { name: "State" })
  await expect(picker.locator("option")).toHaveCount(states.length)
  await expect(frame.locator(".stand-state")).toHaveCount(1)
  await expect(frame.locator(".stand-cell")).toHaveCount(themes.length)
  await picker.selectOption({ label: "Menu, open" })
  await expect(frame.getByRole("heading", { name: "Menu, open" })).toBeVisible()
  await expect(frame.locator(".stand-window")).toHaveCount(themes.length)
  await expect(frame.locator(".stand-masthead, .masthead")).toHaveCount(0)
  await expect.poll(heightMatchesContent).toBe(true)
  const standHeight = await reportedHeight()
  expect(standHeight).toBeGreaterThan(demoHeight)
  await expect.poll(() => frame.locator("html").evaluate(root => ({
    horizontal: root.scrollWidth > root.clientWidth,
    vertical: root.scrollHeight > root.clientHeight,
  }))).toEqual({ horizontal: false, vertical: false })

  await demo.click()
  await expect(frame.getByRole("slider")).toBeVisible()
  await expect.poll(heightMatchesContent).toBe(true)
  expect(await reportedHeight()).toBeLessThan(standHeight)
})
