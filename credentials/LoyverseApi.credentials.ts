import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class LoyverseApi implements ICredentialType {
	name = 'loyverseApi';

	displayName = 'Loyverse API';

	icon: Icon = { light: 'file:../icons/loyverse.svg', dark: 'file:../icons/loyverse.dark.svg' };

	documentationUrl = 'https://help.loyverse.com/help/loyverse-api';

	properties: INodeProperties[] = [
		{
			displayName: 'Access Token',
			name: 'accessToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Personal access token from Loyverse Back Office → Integrations → Access tokens. It gives full access to your Loyverse account, so keep it private.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.accessToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.loyverse.com/v1.0',
			url: '/merchant/',
			method: 'GET',
		},
	};
}
