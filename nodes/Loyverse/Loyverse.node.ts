import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { customerFields, customerOperations } from './descriptions/CustomerDescription';
import { inventoryFields, inventoryOperations } from './descriptions/InventoryDescription';
import { itemFields, itemOperations } from './descriptions/ItemDescription';
import { receiptFields, receiptOperations } from './descriptions/ReceiptDescription';
import { storeFields, storeOperations } from './descriptions/StoreDescription';
import { variantFields, variantOperations } from './descriptions/VariantDescription';
import {
	loyverseApiRequest,
	loyverseApiRequestAllItems,
	removeEmpty,
	toCommaList,
} from './shared/transport';

/** Query params that Loyverse expects as comma-separated id lists. */
const LIST_PARAMS = [
	'items_ids',
	'variants_ids',
	'customer_ids',
	'receipt_numbers',
	'store_ids',
	'variant_ids',
];

function buildQuery(filters: IDataObject): IDataObject {
	const qs: IDataObject = { ...filters };
	for (const key of LIST_PARAMS) {
		if (key in qs) qs[key] = toCommaList(qs[key]);
	}
	return removeEmpty(qs);
}

export class Loyverse implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Loyverse',
		name: 'loyverse',
		icon: { light: 'file:../../icons/loyverse.svg', dark: 'file:../../icons/loyverse.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Read and update data in Loyverse POS: items, receipts, customers and stock',
		defaults: {
			name: 'Loyverse',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'loyverseApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Customer', value: 'customer' },
					{ name: 'Inventory', value: 'inventory' },
					{ name: 'Item', value: 'item' },
					{ name: 'Receipt', value: 'receipt' },
					{ name: 'Store', value: 'store' },
					{ name: 'Variant', value: 'variant' },
				],
				default: 'receipt',
			},
			...customerOperations,
			...customerFields,
			...inventoryOperations,
			...inventoryFields,
			...itemOperations,
			...itemFields,
			...receiptOperations,
			...receiptFields,
			...storeOperations,
			...storeFields,
			...variantOperations,
			...variantFields,
		],
	};

	methods = {
		loadOptions: {
			async getStores(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const stores = await loyverseApiRequestAllItems.call(
					this,
					'/stores',
					'stores',
					{},
					undefined,
					false,
				);
				return stores
					.map((store) => ({
						name: (store.name as string) || (store.id as string),
						value: store.id as string,
					}))
					.sort((a, b) => a.name.localeCompare(b.name));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let responseData: IDataObject | IDataObject[] = {};

				const getMany = async (endpoint: string, listKey: string, paginated = true) => {
					const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
					const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
					const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
					const all = await loyverseApiRequestAllItems.call(
						this,
						endpoint,
						listKey,
						buildQuery(filters),
						limit,
						paginated,
					);
					return limit === undefined ? all : all.slice(0, limit);
				};

				if (resource === 'item') {
					if (operation === 'get') {
						const itemId = this.getNodeParameter('itemId', i) as string;
						responseData = await loyverseApiRequest.call(
							this,
							'GET',
							`/items/${encodeURIComponent(itemId)}`,
						);
					} else if (operation === 'getAll') {
						responseData = await getMany('/items', 'items');
					}
				} else if (resource === 'variant') {
					if (operation === 'get') {
						const variantId = this.getNodeParameter('variantId', i) as string;
						responseData = await loyverseApiRequest.call(
							this,
							'GET',
							`/variants/${encodeURIComponent(variantId)}`,
						);
					} else if (operation === 'getAll') {
						responseData = await getMany('/variants', 'variants');
					}
				} else if (resource === 'customer') {
					if (operation === 'create') {
						const name = this.getNodeParameter('name', i) as string;
						const additionalFields = this.getNodeParameter(
							'additionalFields',
							i,
							{},
						) as IDataObject;
						responseData = await loyverseApiRequest.call(
							this,
							'POST',
							'/customers',
							{},
							removeEmpty({ ...additionalFields, name }),
						);
					} else if (operation === 'get') {
						const customerId = this.getNodeParameter('customerId', i) as string;
						responseData = await loyverseApiRequest.call(
							this,
							'GET',
							`/customers/${encodeURIComponent(customerId)}`,
						);
					} else if (operation === 'update') {
						const customerId = this.getNodeParameter('customerId', i) as string;
						const updateFields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
						if (Object.keys(removeEmpty(updateFields)).length === 0) {
							throw new NodeOperationError(this.getNode(), 'Add at least one field to update', {
								itemIndex: i,
							});
						}
						// Loyverse creates or updates through the same POST. Send the full record
						// so fields that are not being changed are kept as they are.
						const existing = await loyverseApiRequest.call(
							this,
							'GET',
							`/customers/${encodeURIComponent(customerId)}`,
						);
						const writable = [
							'name',
							'email',
							'phone_number',
							'address',
							'city',
							'region',
							'postal_code',
							'country_code',
							'customer_code',
							'note',
						];
						const body: IDataObject = { id: customerId };
						for (const key of writable) {
							if (existing[key] !== undefined && existing[key] !== null) body[key] = existing[key];
						}
						Object.assign(body, removeEmpty(updateFields));
						responseData = await loyverseApiRequest.call(this, 'POST', '/customers', {}, body);
					} else if (operation === 'getAll') {
						responseData = await getMany('/customers', 'customers');
					}
				} else if (resource === 'receipt') {
					if (operation === 'get') {
						const receiptNumber = this.getNodeParameter('receiptNumber', i) as string;
						responseData = await loyverseApiRequest.call(
							this,
							'GET',
							`/receipts/${encodeURIComponent(receiptNumber)}`,
						);
					} else if (operation === 'getAll') {
						responseData = await getMany('/receipts', 'receipts');
					}
				} else if (resource === 'inventory') {
					if (operation === 'getAll') {
						responseData = await getMany('/inventory', 'inventory_levels');
					} else if (operation === 'setStock') {
						const storeId = this.getNodeParameter('storeId', i) as string;
						const variantId = this.getNodeParameter('variantId', i) as string;
						const stockAfter = this.getNodeParameter('stockAfter', i) as number;
						const response = await loyverseApiRequest.call(
							this,
							'POST',
							'/inventory',
							{},
							{
								inventory_levels: [
									{ variant_id: variantId, store_id: storeId, stock_after: stockAfter },
								],
							},
						);
						const levels = response.inventory_levels as IDataObject[] | undefined;
						responseData = levels ?? response;
					}
				} else if (resource === 'store') {
					if (operation === 'get') {
						const storeId = this.getNodeParameter('storeId', i) as string;
						responseData = await loyverseApiRequest.call(
							this,
							'GET',
							`/stores/${encodeURIComponent(storeId)}`,
						);
					} else if (operation === 'getAll') {
						responseData = await getMany('/stores', 'stores', false);
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown resource: ${resource}`, {
						itemIndex: i,
					});
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(responseData),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
