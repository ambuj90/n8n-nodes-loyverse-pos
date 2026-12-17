import type { INodeProperties } from 'n8n-workflow';
import { showDeletedOption } from './common';

export const storeOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['store'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get a store', action: 'Get a store' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many stores',
				action: 'Get many stores',
			},
		],
		default: 'getAll',
	},
];

export const storeFields: INodeProperties[] = [
	{
		displayName: 'Store Name or ID',
		name: 'storeId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getStores' },
		required: true,
		default: '',
		displayOptions: { show: { resource: ['store'], operation: ['get'] } },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['store'], operation: ['getAll'] } },
		options: [showDeletedOption],
	},
];
