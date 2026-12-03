import { getCiosPage } from './secret';
import { getCompletions, sections } from './completions';
import { makeCachedRequest } from './cache';

// @ts-expect-error insane typing hack
import _template from './template.html';
const template: string = _template;
// @ts-expect-error
import _klass from './class.html';
const klass: string = _klass;

const THRESHOLD = 85;

export default {
	async fetch(request, env, ctx) {
		const result = await makeCachedRequest(env, ctx, 'completions', async () => {
			const html = await getCiosPage();
			return getCompletions(html);
		});
		if ('titlesMissing' in result) {
			return new Response('error fetching CIOS completion', {
				status: 500,
				headers: { 'Content-Type': 'text/plain' },
			});
		}

		const classes = sections.map((title) => {
			const completion = result.completions[title];
			const percent = Math.floor((completion.responded / completion.total) * 100).toString();
			return klass
				.replaceAll('%%status%%', completion.responded * 100 >= THRESHOLD * completion.total ? 'reached' : '')
				.replaceAll('%%title%%', title)
				.replaceAll('%%percent%%', percent)
				.replaceAll('%%total%%', completion.total.toString())
				.replaceAll('%%responded%%', completion.responded.toString());
		});

		return new Response(
			template.replaceAll('%%classes%%', classes.join('\n')).replaceAll('%%threshold%%', THRESHOLD.toString()).replaceAll(
				'%%lastUpdated%%',
				new Date(result.lastUpdated).toLocaleString('en-US', {
					timeZone: 'America/New_York',
					timeZoneName: 'short',
				}),
			),
			{
				status: 200,
				headers: { 'Content-Type': 'text/html' },
			},
		);
	},
} satisfies ExportedHandler<Env>;
