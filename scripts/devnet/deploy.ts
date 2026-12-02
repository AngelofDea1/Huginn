import { execSync } from 'node:child_process';

console.log('Deploying Huginn program to Solana devnet...');
execSync('anchor deploy --provider.cluster devnet', { stdio: 'inherit' });
console.log('Devnet deployment complete. Record the Program ID in docs/DEPLOYMENTS.md.');
