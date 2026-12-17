import type { INodeProperties } from 'n8n-workflow';
import { dateRangeFilterOptions, getManyFields } from './common';

export const receiptOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['receipt'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get a receipt', action: 'Get a receipt' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many receipts, newest first',
				action: 'Get many receipts',
			},
		],
		default: 'getAll',
	},
];

export const receiptFields: INodeProperties[] = [
	{
		displayName: 'Receipt Number',
		name: 'receiptNumber',
		type: 'string',
		required: true,
		default: '',
		placeholder: '1-1001',
		displayOptions: { show: { resource: ['receipt'], operation: ['get'] } },
		description: 'The receipt number, as shown on the receipt',
	},
	...getManyFields('receipt'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['receipt'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Before Receipt Number',
				name: 'before_receipt_number',
				type: 'string',
				default: '',
				description: 'Only return receipts created before this receipt',
			},
			...dateRangeFilterOptions,
			{
				displayName: 'Receipt Numbers',
				name: 'receipt_numbers',
				type: 'string',
				default: '',
				description: 'Comma-separated list of receipt numbers to return',
			},
			{
				displayName: 'Since Receipt Number',
				name: 'since_receipt_number',
				type: 'string',
				default: '',
				description: 'Only return receipts created after this receipt',
			},
			{
				displayName: 'Store Name or ID',
				name: 'store_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getStores' },
				default: '',
				description:
					'Only return receipts from this store. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
];
