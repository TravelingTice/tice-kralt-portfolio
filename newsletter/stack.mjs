import { readFileSync } from 'node:fs'
const ref = (Ref) => ({ Ref }),
	attr = (id, key = 'Arn') => ({ 'Fn::GetAtt': [id, key] })
const Resources = {}
function add(name, type, Properties, extra = {}) {
	Resources[name] = { Type: 'AWS::' + type, Properties, ...extra }
}
add(
	'Readers',
	'DynamoDB::Table',
	{
		BillingMode: 'PAY_PER_REQUEST',
		KeySchema: [
			{ AttributeName: 'pk', KeyType: 'HASH' },
			{ AttributeName: 'sk', KeyType: 'RANGE' }
		],
		AttributeDefinitions: ['pk', 'sk'].map((AttributeName) => ({
			AttributeName,
			AttributeType: 'S'
		})),
		TimeToLiveSpecification: { AttributeName: 'expires', Enabled: true }
	},
	{ DeletionPolicy: 'Retain', UpdateReplacePolicy: 'Retain' }
)
add('Events', 'SNS::Topic', {})
add('Publish', 'SNS::TopicPolicy', {
	Topics: [ref('Events')],
	PolicyDocument: {
		Version: '2012-10-17',
		Statement: [
			{
				Effect: 'Allow',
				Principal: { Service: 'ses.amazonaws.com' },
				Action: 'sns:Publish',
				Resource: ref('Events'),
				Condition: {
					StringEquals: { 'AWS:SourceAccount': ref('AWS::AccountId') }
				}
			}
		]
	}
})
add('Tracking', 'SES::ConfigurationSet', { Name: 'tice-weekly' })
add(
	'TrackingEvents',
	'SES::ConfigurationSetEventDestination',
	{
		ConfigurationSetName: ref('Tracking'),
		EventDestination: {
			Name: 'events',
			Enabled: true,
			MatchingEventTypes: [
				'send',
				'delivery',
				'bounce',
				'complaint',
				'open',
				'click',
				'reject'
			],
			SnsDestination: { TopicARN: ref('Events') }
		}
	},
	{ DependsOn: 'Publish' }
)
add('Execution', 'IAM::Role', {
	AssumeRolePolicyDocument: {
		Version: '2012-10-17',
		Statement: [
			{
				Effect: 'Allow',
				Principal: { Service: 'lambda.amazonaws.com' },
				Action: 'sts:AssumeRole'
			}
		]
	},
	ManagedPolicyArns: [
		'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole'
	],
	Policies: [
		{
			PolicyName: 'Weekly',
			PolicyDocument: {
				Version: '2012-10-17',
				Statement: [
					{
						Effect: 'Allow',
						Action: [
							'dynamodb:GetItem',
							'dynamodb:PutItem',
							'dynamodb:UpdateItem',
							'dynamodb:Query'
						],
						Resource: attr('Readers')
					},
					{
						Effect: 'Allow',
						Action: 'ses:SendEmail',
						Resource: [
							'identity/news.ticekralt.com',
							'configuration-set/tice-weekly'
						].map((path) => ({
							'Fn::Sub': 'arn:aws:ses:${AWS::Region}:${AWS::AccountId}:' + path
						})),
						Condition: {
							StringEquals: { 'ses:FromAddress': 'tice@news.ticekralt.com' }
						}
					}
				]
			}
		}
	]
})
add('Api', 'Lambda::Function', {
	FunctionName: 'tice-weekly',
	Runtime: 'nodejs22.x',
	Handler: 'index.handler',
	Role: attr('Execution'),
	Timeout: 30,
	MemorySize: 256,
	Environment: {
		Variables: {
			TABLE: ref('Readers'),
			SIGNUP: ref('SignupKey'),
			REPLY: ref('ReplyKey'),
			OWNER: ref('Owner'),
			READ_KEY: ref('ReadKey'),
			PUSH_KEY: ref('PushKey'),
			ONE_CLICK: { Ref: 'OneClickUrl' }
		}
	},
	Code: {
		ZipFile: readFileSync(new URL('handler.cjs', import.meta.url), 'utf8')
	}
})
add('Url', 'Lambda::Url', { AuthType: 'NONE', TargetFunctionArn: attr('Api') })
for (const [id, options] of Object.entries({
	UrlInvoke: {
		Action: 'lambda:InvokeFunctionUrl',
		Principal: '*',
		FunctionUrlAuthType: 'NONE'
	},
	Invoke: {
		Action: 'lambda:InvokeFunction',
		Principal: '*',
		InvokedViaFunctionUrl: true
	},
	Feedback: {
		Action: 'lambda:InvokeFunction',
		Principal: 'sns.amazonaws.com',
		SourceArn: ref('Events')
	}
}))
	add(id, 'Lambda::Permission', { FunctionName: ref('Api'), ...options })
add('Subscribe', 'SNS::Subscription', {
	TopicArn: ref('Events'),
	Protocol: 'lambda',
	Endpoint: attr('Api')
})
console.log(
	JSON.stringify({
		Parameters: {
			OneClickUrl: { Type: 'String', Default: '' },
			...Object.fromEntries(
				['SignupKey', 'ReplyKey', 'Owner', 'ReadKey', 'PushKey'].map((k) => [
					k,
					{ Type: 'String', NoEcho: true }
				])
			)
		},
		Resources,
		Outputs: {
			Endpoint: { Value: attr('Url', 'FunctionUrl') },
			Table: { Value: ref('Readers') }
		}
	})
)
