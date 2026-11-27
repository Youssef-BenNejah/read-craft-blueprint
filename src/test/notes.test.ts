import { describe, it, expect } from "vitest";
import { parseNotes } from "../utils/notes";

describe("parseNotes", () => {
  it("returns empty structure for missing notes", () => {
    const p = parseNotes(undefined);
    expect(p.acceptanceCriteria).toEqual([]);
    expect(p.subtasks).toEqual([]);
    expect(p.checklist).toEqual({ total: 0, done: 0, remaining: 0 });
    expect(p.sections).toEqual([]);
  });

  it("reads the markdown-heading shape (TicTak style)", () => {
    const p = parseNotes(
      [
        "## Overview",
        "Priority P0 · Complexity 1/3 · Area API · Verification: Confirmed",
        "",
        "## Verification (27 Nov 2026)",
        "`main.yml` deploys on push to `main`.",
        "",
        "## Subtasks",
        "- [ ] CI: `mvn verify` → image tagged with the git SHA.",
        "- [x] Keep the last few images and document a rollback.",
        "",
        "## Acceptance Criteria",
        "- A failing test blocks deploy",
        "- Rolling back takes under 5 minutes",
      ].join("\n"),
    );

    expect(p.meta.Priority).toBe("P0");
    expect(p.meta.Complexity).toBe("1/3");
    expect(p.meta.Area).toBe("API");
    expect(p.meta.Verification).toBe("Confirmed");
    expect(p.subtasks).toEqual([
      { text: "CI: `mvn verify` → image tagged with the git SHA.", done: false },
      { text: "Keep the last few images and document a rollback.", done: true },
    ]);
    expect(p.acceptanceCriteria).toEqual([
      "A failing test blocks deploy",
      "Rolling back takes under 5 minutes",
    ]);
    expect(p.verification).toEqual(["`main.yml` deploys on push to `main`."]);
    expect(p.checklist).toEqual({ total: 2, done: 1, remaining: 1 });
  });

  it("reads the --- Title --- shape with bare checkboxes (JobScraper style)", () => {
    const p = parseNotes(
      [
        "Start with Mistral 7B — best balance of quality, speed, and multilingual support.",
        "--- Subtasks ---",
        "[ ] AI-01.1: Set up Ollama Docker container with GPU passthrough",
        "[x] AI-01.2: Benchmark both models on 50 sample offers",
      ].join("\n"),
    );

    expect(p.overview).toEqual([
      "Start with Mistral 7B — best balance of quality, speed, and multilingual support.",
    ]);
    expect(p.subtasks).toEqual([
      { text: "AI-01.1: Set up Ollama Docker container with GPU passthrough", done: false },
      { text: "AI-01.2: Benchmark both models on 50 sample offers", done: true },
    ]);
    expect(p.checklist).toEqual({ total: 2, done: 1, remaining: 1 });
  });

  it("reads inline AC: and Q: markers (Caisse Sénégal style)", () => {
    const a = parseNotes("AC: modal OUI/NON/ANNULER.");
    expect(a.acceptanceCriteria).toEqual(["modal OUI/NON/ANNULER."]);

    const b = parseNotes("Spike. AC: doc archi, choix techno, estimation MVP. Q: auto 1er du mois?");
    expect(b.overview).toEqual(["Spike."]);
    expect(b.acceptanceCriteria).toEqual(["doc archi, choix techno, estimation MVP."]);
    expect(b.openQuestions).toEqual(["auto 1er du mois?"]);
  });

  it("reads the Hope shape: sprint meta, numbered subtasks, JSON data model", () => {
    const p = parseNotes(
      [
        "Sprint: hope-v1 · Day 27 · Lovable ref: /agenda — src/routes/agenda.tsx",
        "",
        "## Subtasks",
        "- [ ] 1. Appointment entity with unified status",
        "- [ ] 2. Range query + practitioner filter",
        "",
        "## Acceptance criteria",
        "- GET /appointments?from=&to= returns the period's appointments",
        "",
        "## Rejection criteria",
        "- Cancelling by deleting the appointment row",
        "",
        "## Test scenarios",
        "- Finish a cancelled appointment → 422",
        "",
        "## Data model",
        '- {"name": "Appointment", "kind": "table"}',
        "",
        "## API endpoints",
        '- {"method": "GET", "path": "/api/appointments"}',
      ].join("\n"),
    );

    expect(p.meta.Sprint).toBe("hope-v1");
    expect(p.meta.Day).toBe("27");
    expect(p.meta["Lovable ref"]).toBe("/agenda — src/routes/agenda.tsx");
    expect(p.subtasks.map(s => s.text)).toEqual([
      "Appointment entity with unified status",
      "Range query + practitioner filter",
    ]);
    expect(p.acceptanceCriteria).toEqual([
      "GET /appointments?from=&to= returns the period's appointments",
    ]);
    expect(p.rejectionCriteria).toEqual(["Cancelling by deleting the appointment row"]);
    expect(p.testScenarios).toEqual(["Finish a cancelled appointment → 422"]);
    expect(p.dataModel).toEqual([{ name: "Appointment", kind: "table" }]);
    expect(p.apiEndpoints).toEqual([{ method: "GET", path: "/api/appointments" }]);
    expect(p.checklist).toEqual({ total: 2, done: 0, remaining: 2 });
  });

  it("keeps unknown headings as their own sections", () => {
    const p = parseNotes("## Rollout plan\n- Behind a flag\n- Deploy to dev first");
    expect(p.sections).toHaveLength(1);
    expect(p.sections[0].key).toBe("other");
    expect(p.sections[0].title).toBe("Rollout plan");
    expect(p.sections[0].items.map(i => i.text)).toEqual(["Behind a flag", "Deploy to dev first"]);
  });

  it("reads the Legy shape: type/points meta plus reference notes", () => {
    const p = parseNotes(
      [
        "Type: Review · Points: 1 · Depends: the PR is open",
        "",
        "## Acceptance criteria",
        '- your comments on the PR, and a "looks good to merge" or a list of blockers.',
        "",
        "## Reference notes",
        "- **Repo:** `bramasquare-mobile/legy-backend` · **Base branch:** `develop`",
      ].join("\n"),
    );

    expect(p.meta.Type).toBe("Review");
    expect(p.meta.Points).toBe("1");
    expect(p.meta.Depends).toBe("the PR is open");
    expect(p.acceptanceCriteria).toEqual([
      'your comments on the PR, and a "looks good to merge" or a list of blockers.',
    ]);
    expect(p.referenceNotes).toEqual([
      "**Repo:** `bramasquare-mobile/legy-backend` · **Base branch:** `develop`",
    ]);
  });
});
