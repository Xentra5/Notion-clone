import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIconifySvgUrl,
  CURATED_LANGUAGE_LOGOS,
  formatIconDisplayName,
  mapIconifySearchResults,
} from "../lib/icon-api.ts";

test("buildIconifySvgUrl allowlists prefixes and blocks unsafe slugs", () => {
  assert.equal(
    buildIconifySvgUrl("devicon", "cplusplus"),
    "https://api.iconify.design/devicon/cplusplus.svg"
  );
  assert.equal(
    buildIconifySvgUrl("logos", "django-icon"),
    "https://api.iconify.design/logos/django-icon.svg"
  );
  assert.equal(buildIconifySvgUrl("evil", "python"), null);
  assert.equal(buildIconifySvgUrl("devicon", "../secret"), null);
  assert.equal(buildIconifySvgUrl("devicon", "a/b"), null);
});

test("CURATED_LANGUAGE_LOGOS has unique IDs, valid Iconify URLs, and includes core languages", () => {
  const ids = new Set<string>();
  for (const logo of CURATED_LANGUAGE_LOGOS) {
    assert.equal(ids.has(logo.id), false, `Duplicate logo id: ${logo.id}`);
    ids.add(logo.id);
    assert.ok(buildIconifySvgUrl(logo.prefix, logo.slug), `Invalid URL spec for ${logo.id}`);
  }
  for (const expected of ["logo:c", "logo:cpp", "logo:csharp", "logo:java", "logo:kotlin", "logo:swift", "logo:php", "logo:ruby", "logo:dart", "logo:sql"]) {
    assert.ok(ids.has(expected), `Expected ${expected} in CURATED_LANGUAGE_LOGOS`);
  }
});

test("mapIconifySearchResults filters wordmarks, deduplicates URLs, and formats names", () => {
  assert.equal(formatIconDisplayName("cplusplus"), "C++");
  assert.equal(formatIconDisplayName("csharp"), "C#");
  assert.equal(formatIconDisplayName("vuejs"), "Vue.js");

  const mapped = mapIconifySearchResults([
    "devicon:python",
    "devicon:python-wordmark",
    "devicon:python",
    "badprefix:python",
    "logos:django-icon",
    "devicon:../../evil",
  ]);

  assert.deepEqual(mapped, [
    {
      id: "devicon:python",
      name: "Python",
      prefix: "devicon",
      slug: "python",
      url: "https://api.iconify.design/devicon/python.svg",
    },
    {
      id: "logos:django-icon",
      name: "Django",
      prefix: "logos",
      slug: "django-icon",
      url: "https://api.iconify.design/logos/django-icon.svg",
    },
  ]);
});
