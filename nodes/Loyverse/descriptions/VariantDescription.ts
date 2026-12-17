import type { INodeProperties } from 'n8n-workflow';
import { dateRangeFilterOptions, getManyFields, showDeletedOption } from './common';

export const variantOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['variant'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get an item variant', action: 'Get a variant' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many item variants',
				action: 'Get many variants',
			},
		],
		default: 'getAll',
	},
];

export const variantFields: INodeProperties[] = [
	{
		displayName: 'Variant ID',
		name: 'variantId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['variant'], operation: ['get'] } },
		description: 'The ID (UUID) of the variant',
	},
	...getManyFields('variant'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['variant'], operation: ['getAll'] } },
		options: [
			...dateRangeFilterOptions,
			{
				displayName: 'Item IDs',
				name: 'items_ids',
				type: 'string',
				default: '',
				description: 'Comma-separated list of item IDs whose variants to return',
			},
			showDeletedOption,
			{
				displayName: 'SKU',
				name: 'sku',
				type: 'string',
				default: '',
				description: 'Return the variant with this SKU',
			},
			{
				displayName: 'Variant IDs',
				name: 'variants_ids',
				type: 'string',
				default: '',
				description: 'Comma-separated list of variant IDs to return',
			},
		],
	},
];
