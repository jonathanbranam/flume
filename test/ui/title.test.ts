// The title of a page, from its place and its task.
import { describe, expect, it } from "vitest";
import { parsePlace } from "../../ui/src/paths.ts";
import { pageTitle } from "../../ui/src/title.ts";

const title = (address: string, task?: Parameters<typeof pageTitle>[1]) =>
  pageTitle(parsePlace(address), task);

describe("pageTitle", () => {
  const path = "flume/tasks/page-title-pfcg";
  const named = { path, title: "Web UI: a readable title" };

  it("names a task's page by the file, without .md, and the task's title", () => {
    const of = (name: string) => title(`/docs/root/${path}/${name}`, named);
    expect(of("intent.md")).toBe("intent - Web UI: a readable title - flume");
    expect(of("notes%20on%20tests.md")).toBe("notes on tests - Web UI: a readable title - flume");
    expect(of("task.yaml")).toBe("task.yaml - Web UI: a readable title - flume");
    expect(of("history.jsonl")).toBe("history.jsonl - Web UI: a readable title - flume");
    expect(of("")).toBe("Web UI: a readable title - flume");
  });

  it("has the name of the task's folder where there is no title", () => {
    expect(title(`/docs/root/${path}/intent.md`, { path })).toBe(
      "intent - page-title-pfcg - flume",
    );
    expect(title(`/docs/root/${path}/`, { path })).toBe("page-title-pfcg - flume");
  });

  it("names any other file by its name and its folder's, or the project's at the top", () => {
    expect(title("/docs/web/design/specs/documents.md")).toBe("documents.md - specs - flume");
    expect(title("/docs/web/README.md")).toBe("README.md - web - flume");
    expect(title(`/docs/root/${path}/intent.md`)).toBe("intent.md - page-title-pfcg - flume");
  });

  it("names any other folder by its name and the project's", () => {
    expect(title("/docs/web/design/specs/")).toBe("specs/ - web - flume");
    expect(title("/docs/web/")).toBe("web - flume");
    expect(title("/docs")).toBe("flume");
    expect(title("/waiting")).toBe("Waiting on you - flume");
  });
});
