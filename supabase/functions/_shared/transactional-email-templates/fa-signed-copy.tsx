import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const theme = { background: '#ffffff', navy: '#0A2240', red: '#FF4438' }

function FaSignedCopy({ signerName, franchiseeName, agreementDate, url, expiresOn, inPortal }: {
  signerName?: string; franchiseeName?: string; agreementDate?: string; url?: string; expiresOn?: string; inPortal?: boolean
}) {
  return <Html lang="en"><Head /><Preview>Your fully signed Neuron Garage Franchise Agreement is ready</Preview>
    <Body style={{ backgroundColor: theme.background, color: theme.navy, fontFamily: 'Arial, sans-serif' }}>
      <Container style={{ maxWidth: '600px', padding: '32px 24px' }}>
        <Text>Neuron Garage</Text>
        <Heading>Your signed Franchise Agreement</Heading>
        <Text>{signerName ? `Hi ${signerName},` : 'Hi there,'}</Text>
        <Text>Everyone has now signed the Neuron Garage Franchise Agreement{franchiseeName ? ` for ${franchiseeName}` : ''}, and Neuron Garage has countersigned it.{agreementDate ? ` The agreement is dated ${agreementDate}.` : ''}</Text>
        <Text>Use your private link below to download the fully signed copy. Please save it for your records.</Text>
        <Button href={url} style={{ backgroundColor: theme.red, color: theme.background, padding: '14px 24px', borderRadius: '6px' }}>Download the signed agreement</Button>
        <Text>This link is only for you. Please do not forward it.{expiresOn ? ` It stops working on ${expiresOn}.` : ''}{inPortal ? ' You can also download the signed copy any time from your Neuron Garage portal, under Step 5.' : ' If it stops working, reply to ask us for a new one.'}</Text>
        <Text>Questions? Kaylie Reed, kaylie.reed@neurongarage.com, (970) 239-1054.</Text>
      </Container>
    </Body>
  </Html>
}

export const template = {
  component: FaSignedCopy,
  subject: 'Your signed Neuron Garage Franchise Agreement',
  displayName: 'Franchise agreement signed copy',
  previewData: { signerName: 'Susan Doe', franchiseeName: 'Susan Doe (XYZ LLC)', agreementDate: 'December 15, 2026', url: 'https://neuron-garage-franchise.lovable.app/signed-agreement', expiresOn: 'January 14, 2027', inPortal: true },
} satisfies TemplateEntry
