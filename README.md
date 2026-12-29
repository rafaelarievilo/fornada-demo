# Fornada | Demonstração local

Aplicação de gestão de padarias em React e TypeScript. Acompanhe a produção, registre perdas, faça vendas com pagamentos divididos e confira o caixa.

## Como testar

Com Node.js 22.17+ e npm, execute na raiz do projeto:

```sh
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

Abra http://127.0.0.1:4174 em uma única aba. No PowerShell, use npm.cmd se necessário.

Em Estoque, cadastre um produto com 24 unidades. Abra o caixa e venda 6 unidades no PDV. Confira o saldo de 18 unidades e o registro no caixa.

Use apenas dados fictícios. Os registros ficam neste navegador em localStorage, sem autenticação, sincronização nem backup. Esta edição não inclui o serviço online e não processa pagamentos reais.

Desenvolvido por [Rafael de Oliveira](https://github.com/rafaelarievilo).
