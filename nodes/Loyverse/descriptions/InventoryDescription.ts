import type { INodeProperties } from 'n8n-workflow';
import { getManyFields } from './common';

export const inventoryOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['inventory'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get stock levels per variant and store',
				action: 'Get many inventory levels',
			},
			{
				name: 'Set Stock',
				value: 'setStock',
				description: 'Set the stock level of a variant in a store',
				action: 'Set the stock level',
			},
		],
		default: 'getAll',
	},
];

export const inventoryFields: INodeProperties[] = [
	{
		displayName: 'Store Name or ID',
		name: 'storeId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getStores' },
		required: true,
		default: '',
		displayOptions: { show: { resource: ['inventory'], operation: ['setStock'] } },
		description:
			'Store whose stock to set. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Variant ID',
		name: 'variantId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['inventory'], operation: ['setStock'] } },
		description: 'The ID (UUID) of the item variant',
	},
	{
		displayName: 'Stock After',
		name: 'stockAfter',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: { show: { resource: ['inventory'], operation: ['setStock'] } },
		description: 'The new stock level. This replaces the current level, it is not added to it.',
	},
	...getManyFields('inventory'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['inventory'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Store IDs',
				name: 'store_ids',
				type: 'string',
				default: '',
				description: 'Comma-separated list of store IDs',
			},
			{
				displayName: 'Updated After',
				name: 'updated_at_min',
				type: 'dateTime',
				default: '',
				description: 'Only return levels updated at or after this time',
			},
			{
				displayName: 'Updated Before',
				name: 'updated_at_max',
				type: 'dateTime',
				default: '',
				description: 'Only return levels updated at or before this time',
			},
			{
				displayName: 'Variant IDs',
				name: 'variant_ids',
				type: 'string',
				default: '',
				description: 'Comma-separated list of variant IDs',
			},
		],
	},
];
