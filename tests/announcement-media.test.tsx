import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PostBody } from "../src/components/announcements/PostBody";
import { NewsCard } from "../src/components/home-feed/NewsCard";
import { readPictures, updatePictureSrc } from "../src/lib/updates";

const uploaded = "/api/public/piece-img/123e4567-e89b-42d3-a456-426614174000/post-abc.jpg";

test("announcement pictures can use an uploaded, checked picture", () => {
  expect(updatePictureSrc(uploaded)).toBe(true);
  expect(updatePictureSrc("https://example.com/picture.jpg")).toBe(false);
  expect(readPictures([{ src: uploaded, alt: "A new board" }])).toEqual([{ src: uploaded, alt: "A new board" }]);
});

test("an announcement video plays only after a tap and leaves no raw link in the text", () => {
  const html = renderToStaticMarkup(<PostBody showVideo body={"Watch the new board.\n\nhttps://www.youtube.com/watch?v=abcdefghijk"} />);
  expect(html).toContain("Watch the new board.");
  expect(html).toContain('aria-label="Play the video from YouTube"');
  expect(html).not.toContain("https://www.youtube.com/watch");
});

test("the Home news card uses the first picture as its thumbnail", () => {
  const html = renderToStaticMarkup(<NewsCard newest={false} onDone={() => {}} news={{
    id: "123e4567-e89b-42d3-a456-426614174000",
    title: "New year, new look",
    body: "See what is new.",
    kind: "update",
    pictures: [{ src: "/updates/home-feed.png", alt: "The new Home feed" }, { src: uploaded, alt: "A second picture" }],
    cta_label: null,
    cta_href: null,
    forum_topic_id: null,
    published_at: "2027-01-01T00:00:00Z",
  }} />);
  expect(html).toContain('src="/updates/home-feed.png"');
  expect(html).toContain('alt="The new Home feed"');
  expect(html).not.toContain(`src="${uploaded}"`);
});
