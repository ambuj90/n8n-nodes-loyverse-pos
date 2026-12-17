import type { INodeProperties } from 'n8n-workflow';
import { dateRangeFilterOptions, getManyFields, showDeletedOption } from './common';

export const itemOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['item'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get an item', action: 'Get an item' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many items',
				action: 'Get many items',
			},
		],
		default: 'getAll',
	},
];

export const itemFields: INodeProperties[] = [
	{
		displayName: 'Item ID',
		name: 'itemId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['item'], operation: ['get'] } },
		description: 'The ID (UUID) of the item',
	},
	...getManyFields('item'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['item'], operation: ['getAll'] } },
		options: [
			...dateRangeFilterOptions,
			{
				displayName: 'Item IDs',
				name: 'items_ids',
				type: 'string',
				default: '',
				description: 'Comma-separated list of item IDs to return',
			},
			showDeletedOption,
		],
	},
];
