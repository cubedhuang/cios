import parse from 'node-html-parser';

export const titles = {
	'Fall 2026 CS 2110 Lecture A': 'A',
	'Fall 2026 CS 2110 Lecture FAA': 'A',
	'Fall 2026 CS 2110 Lecture B': 'B',
	'Fall 2026 CS 2110 Lecture FAB': 'B',
	'Fall 2026 CS 2110 Lecture C': 'C',
	'Fall 2026 CS 2110 Lecture FAC': 'C',
	'Fall 2026 CS 2110 Lecture D': 'D',
	'Fall 2026 CS 2110 Lecture FAD': 'D',
	'Fall 2026 CS 2110 Lecture O1': 'O1',
} as const;

export const sections = [...new Set(Object.values(titles))];

export type Completion = { responded: number; total: number };
export type Completions = Record<string, Completion>;
export type CompletionsResult = ({ completions: Record<string, Completion> } | { titlesMissing: string[] }) & { lastUpdated: number };

export function getCompletions(html: string): CompletionsResult {
	const root = parse(html);

	const completions: Record<string, Completion | null> = Object.fromEntries(Object.keys(titles).map((title) => [title, null]));

	for (const course of root.querySelectorAll('.MyEvalCenterToBeOpened, .MyEvalCenterOpened')) {
		const title = course.querySelector('.classTitle')?.text ?? '';
		if (!Object.hasOwn(completions, title) || completions[title] !== null) continue;

		const respondedNumbers = course.querySelectorAll('.spanRespondedNumbers');
		completions[title] = {
			responded: parseInt(respondedNumbers[0].text),
			total: parseInt(respondedNumbers[2].text),
		};
	}

	const titlesMissing = Object.entries(completions)
		.filter(([_, v]) => v === null)
		.map(([t]) => t);
	if (titlesMissing.length) {
		return { titlesMissing, lastUpdated: Date.now() };
	}

	const merged: Completions = {};
	for (const [title, completion] of Object.entries(completions as Completions)) {
		const section = titles[title as keyof typeof titles];
		merged[section] ??= { responded: 0, total: 0 };
		merged[section].responded += completion.responded;
		merged[section].total += completion.total;
	}

	return { completions: merged, lastUpdated: Date.now() };
}
