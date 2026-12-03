import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ChatMarkdown } from "../../../src/frontend/components/modals/ChatMarkdown";

const html = (text: string) => render(<ChatMarkdown text={text} />).container;

describe("ChatMarkdown", () => {
  it("renders bold, italics and inline code without the markers", () => {
    const el = html("The **market regime** is *Sideways*, read from `log_return_20d` and __VIX__ with _care_.");
    expect(el.querySelector("strong")?.textContent).toBe("market regime");
    expect([...el.querySelectorAll("em")].map((e) => e.textContent)).toEqual(["Sideways", "care"]);
    expect(el.querySelector("code")?.textContent).toBe("log_return_20d");
    expect(el.querySelectorAll("strong")[1]?.textContent).toBe("VIX");
    expect(el.textContent).not.toMatch(/[*`]/);
  });

  it("leaves snake_case words and lone asterisks alone", () => {
    const el = html("Uses realized_vol_20d and 5 * 3 * 2.");
    expect(el.querySelector("em")).toBeNull();
    expect(el.textContent).toBe("Uses realized_vol_20d and 5 * 3 * 2.");
  });

  it("renders bullet and numbered lists, paragraphs and headings", () => {
    const el = html("### Summary\nIntro line\nsecond line\n\n- one\n* **two**\n\n1. first\n2. second\n\nClosing.");
    expect(el.querySelector("ul")?.querySelectorAll("li")).toHaveLength(2);
    expect(el.querySelector("ul li strong")?.textContent).toBe("two");
    expect([...el.querySelectorAll("ol li")].map((li) => li.textContent)).toEqual(["first", "second"]);
    const paragraphs = [...el.querySelectorAll("p")].map((p) => p.textContent);
    expect(paragraphs).toEqual(["Summary", "Intro linesecond line", "Closing."]);
    expect(el.querySelectorAll("p")[1].querySelector("br")).not.toBeNull();
    expect(el.textContent).not.toContain("#");
  });

  it("links http(s) targets safely", () => {
    const link = html("See [NSE](https://www.nseindia.com) for data.").querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://www.nseindia.com");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.textContent).toBe("NSE");
  });

  it("keeps raw HTML and javascript: links inert", () => {
    const el = html(
      'Hi <img src=x onerror="alert(1)"> <script>alert(2)</script> [click](javascript:alert(3)) [data](data:text/html,x) **<b>bold</b>**'
    );
    expect(el.querySelector("img, script, b, a")).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(el.textContent).toContain("<script>alert(2)</script>");
    expect(el.textContent).toContain("click");
    expect(el.querySelector("strong")?.textContent).toBe("<b>bold</b>");
    // everything above is text: no element carries an attribute that could run or navigate
    expect(el.querySelector("[onerror], [href], [src]")).toBeNull();
    expect(el.innerHTML).toContain("&lt;img");
  });
});
