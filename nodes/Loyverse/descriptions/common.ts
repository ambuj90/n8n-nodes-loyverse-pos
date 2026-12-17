import type { INodeProperties } from 'n8n-workflow';

/** "Return All" + "Limit" pair for a Get Many operation. */
export function getManyFields(resource: string): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			displayOptions: { show: { resource: [resource], operation: ['getAll'], returnAll: [false] } },
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
		},
	];
}

/** Created/updated date range filters shared by most list endpoints. */
export const dateRangeFilterOptions: INodeProperties[] = [
	{
		displayName: 'Created After',
		name: 'created_at_min',
		type: 'dateTime',
		default: '',
		description: 'Only return records created at or after this time',
	},
	{
		displayName: 'Created Before',
		name: 'created_at_max',
		type: 'dateTime',
		default: '',
		description: 'Only return records created at or before this time',
	},
	{
		displayName: 'Updated After',
		name: 'updated_at_min',
		type: 'dateTime',
		default: '',
		description: 'Only return records updated at or after this time',
	},
	{
		displayName: 'Updated Before',
		name: 'updated_at_max',
		type: 'dateTime',
		default: '',
		description: 'Only return records updated at or before this time',
	},
];

export const showDeletedOption: INodeProperties = {
	displayName: 'Show Deleted',
	name: 'show_deleted',
	type: 'boolean',
	default: false,
	description: 'Whether to include deleted records',
};
