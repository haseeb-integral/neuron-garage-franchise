import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const theme = { background: '#ffffff', navy: '#0A2240', red: '#FF4438' }

function FaSignerInvite({ signerName, franchiseeName, itemText, url, expiresOn }: {
  signerName?: string; franchiseeName?: string; itemText?: string; url?: string; expiresOn?: string
}) {
  return <Html lang="en"><Head /><Preview>Please review and sign the Neuron Garage Franchise Agreement</Preview>
    <Body style={{ backgroundColor: theme.background, color: theme.navy, fontFamily: 'Arial, sans-serif' }}>
      <Container style={{ maxWidth: '600px', padding: '32px 24px' }}>
        <Text>Neuron Garage</Text>
        <Heading>Please sign the Franchise Agreement</Heading>
        <Text>{signerName ? `Hi ${signerName},` : 'Hi there,'}</Text>
        <Text>{franchiseeName || 'A Neuron Garage franchise owner'} is signing a Neuron Garage Franchise Agreement. You are asked to sign {itemText || 'one part of it'}.</Text>
        <Text>Use your private link below. You can read the full agreement before you sign. You do not need an account.</Text>
        <Button href={url} style={{ backgroundColor: theme.red, color: theme.background, padding: '14px 24px', borderRadius: '6px' }}>Review and sign</Button>
        <Text>This link is only for you. Please do not forward it.{expiresOn ? ` It stops working on ${expiresOn}.` : ''}</Text>
        <Text>Questions? Kaylie Reed, kaylie.reed@neurongarage.com, (970) 239-1054.</Text>
      </Container>
    </Body>
  </Html>
}

export const template = {
  component: FaSignerInvite,
  subject: 'Please sign: Neuron Garage Franchise Agreement',
  displayName: 'Franchise agreement signing link',
  previewData: { signerName: 'Pat Doe', franchiseeName: 'Susan Doe', itemText: 'the Spouse or Partner Consent (Exhibit B)', url: 'https://neuron-garage-franchise.lovable.app/sign-agreement', expiresOn: 'December 28, 2026' },
} satisfies TemplateEntry
