namespace Netgrid.Windows;

internal sealed class RuntimeConfigException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

// The same bindings, origins and loopback-only administration apply to both
// a fresh runtime and an explicitly requested change of operating mode.
internal record InstallationNetwork(string DeploymentProfile, string? LanAddress, int WebPort, int ServerPort)
{
    public bool IsPrivateLan => DeploymentProfile == "private_lan";
    public string PublicHost => IsPrivateLan ? LanAddress! : "127.0.0.1";

    public Dictionary<string, string> Assignments()
    {
        var loopbackWeb = $"http://127.0.0.1:{WebPort}";
        var loopbackServer = $"http://127.0.0.1:{ServerPort}";
        var publicWeb = $"http://{PublicHost}:{WebPort}";
        var publicServer = $"http://{PublicHost}:{ServerPort}";
        return new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["NETGRID_SERVER_HOST"] = IsPrivateLan ? "0.0.0.0" : "127.0.0.1",
            ["NETGRID_SERVER_PORT"] = ServerPort.ToString(),
            ["HOSTNAME"] = IsPrivateLan ? "0.0.0.0" : "127.0.0.1",
            ["PORT"] = WebPort.ToString(),
            ["NETGRID_DEPLOYMENT_PROFILE"] = DeploymentProfile,
            ["NETGRID_WEB_BASE_URL"] = publicWeb,
            ["NETGRID_SERVER_BASE_URL"] = publicServer,
            ["NETGRID_ALLOWED_ORIGINS"] = IsPrivateLan ? $"{publicWeb},{loopbackWeb}" : loopbackWeb,
            ["NEXT_PUBLIC_NETGRID_SERVER_URL"] = publicServer,
            ["NETGRID_LAUNCHER_WEB_URL"] = loopbackWeb,
            ["NETGRID_LAUNCHER_SERVER_URL"] = loopbackServer,
            ["NETGRID_RATE_LIMIT_PROFILE"] = IsPrivateLan ? "private_internet" : "local",
            ["NETGRID_MAINTENANCE_BASE_URL"] = loopbackWeb,
            ["NETGRID_MAINTENANCE_ALLOWED_ORIGINS"] = loopbackWeb,
        };
    }
}

internal static class FirewallConfigurator
{
    private const int PrivateProfile = 2;
    private const int InboundDirection = 1;
    private const int AllowAction = 1;
    private const int TcpProtocol = 6;
    private static readonly string[] RuleNames = ["NETGRID Web (Private)", "NETGRID Server (Private)"];

    private static object Rules() => CreateCom("HNetCfg.FwPolicy2", "firewall_policy_unavailable").Rules;

    public static void Apply(InstallationNetwork network, string programRoot) =>
        ApplyRules(network, programRoot, Rules(), () => CreateCom("HNetCfg.FWRule", "firewall_rule_unavailable"));

    internal static void ApplyRules(InstallationNetwork network, string programRoot, dynamic rules, Func<object> createRule)
    {
        var nodePath = Path.Combine(programRoot, "runtime", "node", "node.exe");
        if (network.IsPrivateLan && !File.Exists(nodePath))
        {
            throw new RuntimeConfigException("firewall_program_missing", "Die installierte Node-Laufzeit für die Firewallregel fehlt.");
        }
        RemoveRules(rules);
        if (!network.IsPrivateLan) return;
        rules.Add(CreateRule(createRule(), RuleNames[0], nodePath, network.WebPort));
        rules.Add(CreateRule(createRule(), RuleNames[1], nodePath, network.ServerPort));
    }

    public static void RemoveRules() => RemoveRules(Rules());

    private static void RemoveRules(dynamic rules)
    {
        foreach (var name in RuleNames)
        {
            var exists = false;
            foreach (dynamic rule in rules)
            {
                if (string.Equals((string)rule.Name, name, StringComparison.Ordinal))
                {
                    exists = true;
                    break;
                }
            }
            if (exists) rules.Remove(name);
        }
    }

    private static object CreateRule(dynamic rule, string name, string applicationPath, int port)
    {
        rule.Name = name;
        rule.Description = "Erlaubt NETGRID ausschließlich in privaten Windows-Netzwerken.";
        rule.ApplicationName = applicationPath;
        rule.Protocol = TcpProtocol;
        rule.LocalPorts = port.ToString();
        rule.Direction = InboundDirection;
        rule.Profiles = PrivateProfile;
        rule.Action = AllowAction;
        rule.Enabled = true;
        return rule;
    }

    private static dynamic CreateCom(string programId, string code)
    {
        var type = Type.GetTypeFromProgID(programId)
            ?? throw new RuntimeConfigException(code, "Die Windows-Firewallverwaltung ist nicht verfügbar.");
        return Activator.CreateInstance(type)
            ?? throw new RuntimeConfigException(code, "Die Windows-Firewallverwaltung konnte nicht geöffnet werden.");
    }
}
